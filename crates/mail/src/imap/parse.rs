use super::command::{Command, ListArgs, QResync, SelectParams, SeqSet, StatusItem};
use super::dates::parse_date_time;
use super::lex::Tok;
use super::limits::Limits;
use super::parse_commands::mailbox_command;
use super::parse_fetch::{parse_fetch, parse_store};
use super::parse_search::parse_search;
use super::response::Reply;
use super::utf7;

pub struct Args<'a> {
    pub toks: &'a [Tok],
    pub pos: usize,
    pub limits: &'a Limits,
}

pub type Parsed<T> = Result<T, Reply>;

pub fn bad<T>(text: &str) -> Parsed<T> {
    Err(Reply::bad(text))
}

impl<'a> Args<'a> {
    pub fn peek(&self) -> Option<&'a Tok> {
        self.toks.get(self.pos)
    }

    pub fn next_tok(&mut self) -> Option<&'a Tok> {
        let tok = self.toks.get(self.pos);
        self.pos += 1;
        tok
    }

    pub fn at_end(&self) -> bool {
        self.pos >= self.toks.len()
    }

    pub fn finish(&self) -> Parsed<()> {
        if self.at_end() {
            Ok(())
        } else {
            bad("unexpected arguments")
        }
    }

    pub fn astring_bytes(&mut self) -> Parsed<Vec<u8>> {
        match self.next_tok() {
            Some(Tok::Atom(text) | Tok::Quoted(text)) => Ok(text.clone().into_bytes()),
            Some(Tok::Literal(bytes)) => Ok(bytes.clone()),
            _ => bad("a string is expected"),
        }
    }

    pub fn astring(&mut self) -> Parsed<String> {
        let bytes = self.astring_bytes()?;
        if bytes.contains(&0) {
            return bad("NUL in argument");
        }
        String::from_utf8(bytes).or_else(|_| bad("argument is not UTF-8"))
    }

    pub fn atom(&mut self) -> Parsed<&'a str> {
        match self.next_tok() {
            Some(Tok::Atom(text)) => Ok(text),
            _ => bad("an atom is expected"),
        }
    }

    pub fn mailbox(&mut self) -> Parsed<String> {
        let raw = self.astring()?;
        if raw.eq_ignore_ascii_case("INBOX") {
            return Ok("INBOX".to_owned());
        }
        utf7::decode(&raw).map_or_else(|| bad("invalid mailbox name"), Ok)
    }

    pub fn number(&mut self) -> Parsed<u64> {
        let text = self.atom()?;
        if text.len() > 20 || text.is_empty() || !text.bytes().all(|b| b.is_ascii_digit()) {
            return bad("a number is expected");
        }
        text.parse().or_else(|_| bad("number out of range"))
    }

    pub fn open(&mut self) -> Parsed<()> {
        match self.next_tok() {
            Some(Tok::Open) => Ok(()),
            _ => bad("( is expected"),
        }
    }

    pub fn eat_open(&mut self) -> bool {
        if matches!(self.peek(), Some(Tok::Open)) {
            self.pos += 1;
            true
        } else {
            false
        }
    }

    pub fn eat_close(&mut self) -> bool {
        if matches!(self.peek(), Some(Tok::Close)) {
            self.pos += 1;
            true
        } else {
            false
        }
    }

    pub fn set(&mut self) -> Parsed<SeqSet> {
        let text = self.atom()?;
        SeqSet::parse(text, self.limits.set_ranges).map_or_else(|| bad("invalid sequence set"), Ok)
    }

    pub fn flags(&mut self, parenthesised: bool) -> Parsed<Vec<String>> {
        if parenthesised {
            self.open()?;
        }
        let mut flags = Vec::new();
        loop {
            if parenthesised && self.eat_close() {
                break;
            }
            let Some(Tok::Atom(text)) = self.peek() else {
                if parenthesised {
                    return bad("invalid flag list");
                }
                break;
            };
            self.pos += 1;
            if flags.len() >= self.limits.flags {
                return bad("too many flags");
            }
            flags.push(check_flag(text, self.limits.flag_bytes)?);
        }
        Ok(flags)
    }
}

pub fn check_flag(text: &str, max_bytes: usize) -> Parsed<String> {
    if let Some(system) = text.strip_prefix('\\') {
        return match system.to_ascii_lowercase().as_str() {
            "seen" => Ok("\\Seen".to_owned()),
            "answered" => Ok("\\Answered".to_owned()),
            "flagged" => Ok("\\Flagged".to_owned()),
            "deleted" => Ok("\\Deleted".to_owned()),
            "draft" => Ok("\\Draft".to_owned()),
            "recent" => bad("\\Recent cannot be set"),
            _ => bad("unknown system flag"),
        };
    }
    let is_atom = !text.is_empty()
        && text.len() <= max_bytes
        && text.bytes().all(|b| {
            b.is_ascii_graphic()
                && !matches!(b, b'(' | b')' | b'{' | b'%' | b'*' | b'"' | b'\\' | b']')
        });
    if is_atom {
        Ok(text.to_owned())
    } else {
        bad("invalid keyword")
    }
}

pub fn status_items(args: &mut Args<'_>) -> Parsed<Vec<StatusItem>> {
    args.open()?;
    let mut items = Vec::new();
    while !args.eat_close() {
        let name = args.atom()?.to_ascii_uppercase();
        items.push(match name.as_str() {
            "MESSAGES" => StatusItem::Messages,
            "RECENT" => StatusItem::Recent,
            "UIDNEXT" => StatusItem::UidNext,
            "UIDVALIDITY" => StatusItem::UidValidity,
            "UNSEEN" => StatusItem::Unseen,
            "DELETED" => StatusItem::Deleted,
            "SIZE" => StatusItem::Size,
            "HIGHESTMODSEQ" => StatusItem::HighestModSeq,
            "APPENDLIMIT" => StatusItem::AppendLimit,
            _ => return bad("unknown status item"),
        });
        if items.len() > 16 {
            return bad("too many status items");
        }
    }
    Ok(items)
}

pub fn select(args: &mut Args<'_>, read_only: bool) -> Parsed<Command> {
    let mailbox = args.mailbox()?;
    let mut params = SelectParams::default();
    if args.eat_open() {
        while !args.eat_close() {
            match args.atom()?.to_ascii_uppercase().as_str() {
                "CONDSTORE" => params.condstore = true,
                "QRESYNC" => params.qresync = Some(qresync(args)?),
                _ => return bad("unknown select parameter"),
            }
        }
    }
    args.finish()?;
    Ok(Command::Select {
        mailbox,
        params,
        read_only,
    })
}

fn qresync(args: &mut Args<'_>) -> Parsed<QResync> {
    args.open()?;
    let uidvalidity = u32::try_from(args.number()?).or_else(|_| bad("invalid uidvalidity"))?;
    let modseq = args.number()?;
    let mut known_uids = None;
    if matches!(args.peek(), Some(Tok::Atom(_))) {
        let text = args.atom()?;
        let limit = args.limits.known_uid_ranges;
        known_uids =
            Some(SeqSet::parse(text, limit).map_or_else(|| bad("invalid known uids"), Ok)?);
    }
    if args.eat_open() {
        let mut depth = 1_u32;
        while depth > 0 {
            match args.next_tok() {
                Some(Tok::Open) => depth += 1,
                Some(Tok::Close) => depth -= 1,
                Some(_) if depth < 3 => {}
                _ => return bad("invalid sequence match data"),
            }
        }
    }
    if !args.eat_close() {
        return bad(") is expected");
    }
    Ok(QResync {
        uidvalidity,
        modseq,
        known_uids,
    })
}

pub fn list(args: &mut Args<'_>) -> Parsed<Command> {
    let mut list = ListArgs::default();
    if args.eat_open() {
        list.extended = true;
        while !args.eat_close() {
            match args.atom()?.to_ascii_uppercase().as_str() {
                "SUBSCRIBED" => list.subscribed_only = true,
                "SPECIAL-USE" => list.special_use_only = true,
                "RECURSIVEMATCH" | "REMOTE" => {}
                _ => return bad("unknown selection option"),
            }
        }
    }
    list.reference = args.astring()?;
    if args.eat_open() {
        list.extended = true;
        while !args.eat_close() {
            list.patterns.push(args.mailbox()?);
            if list.patterns.len() > 16 {
                return bad("too many patterns");
            }
        }
    } else {
        list.patterns.push(args.mailbox()?);
    }
    if matches!(args.peek(), Some(Tok::Atom(word)) if word.eq_ignore_ascii_case("RETURN")) {
        args.pos += 1;
        list.extended = true;
        args.open()?;
        while !args.eat_close() {
            match args.atom()?.to_ascii_uppercase().as_str() {
                "SUBSCRIBED" => list.return_subscribed = true,
                "CHILDREN" => list.return_children = true,
                "SPECIAL-USE" => list.return_special_use = true,
                "STATUS" => list.return_status = Some(status_items(args)?),
                _ => return bad("unknown return option"),
            }
        }
    }
    args.finish()?;
    Ok(Command::List(list))
}

pub fn id(args: &mut Args<'_>) -> Parsed<Command> {
    if matches!(args.peek(), Some(Tok::Atom(word)) if word.eq_ignore_ascii_case("NIL")) {
        args.pos += 1;
        args.finish()?;
        return Ok(Command::Id(None));
    }
    args.open()?;
    let mut pairs = Vec::new();
    while !args.eat_close() {
        if pairs.len() >= args.limits.id_parameters {
            return bad("too many ID parameters");
        }
        let field = args.astring()?;
        let value = if matches!(args.peek(), Some(Tok::Atom(word)) if word.eq_ignore_ascii_case("NIL"))
        {
            args.pos += 1;
            None
        } else {
            Some(args.astring()?)
        };
        if field.len() > args.limits.id_bytes
            || value
                .as_ref()
                .is_some_and(|v| v.len() > args.limits.id_bytes)
        {
            return bad("ID parameter too long");
        }
        pairs.push((field, value));
    }
    args.finish()?;
    Ok(Command::Id(Some(pairs)))
}

pub fn append(args: &mut Args<'_>) -> Parsed<Command> {
    let mailbox = args.mailbox()?;
    let flags = if matches!(args.peek(), Some(Tok::Open)) {
        args.flags(true)?
    } else {
        Vec::new()
    };
    let date = match args.peek() {
        Some(Tok::Quoted(text)) => {
            args.pos += 1;
            Some(parse_date_time(text).map_or_else(|| bad("invalid date-time"), Ok)?)
        }
        _ => None,
    };
    let Some(Tok::Literal(message)) = args.next_tok() else {
        return bad("a message literal is expected");
    };
    args.finish()?;
    Ok(Command::Append {
        mailbox,
        flags,
        date,
        message: message.clone(),
    })
}

fn no_args(args: &Args<'_>, command: Command) -> Parsed<Command> {
    args.finish()?;
    Ok(command)
}

fn parse_uid_command(name: &str, args: &mut Args<'_>) -> Parsed<Command> {
    match name {
        "FETCH" => parse_fetch(args, true),
        "STORE" => parse_store(args, true),
        "SEARCH" => parse_search(args, true),
        "COPY" | "MOVE" => {
            let set = args.set()?;
            let mailbox = args.mailbox()?;
            args.finish()?;
            Ok(if name == "COPY" {
                Command::Copy {
                    uid: true,
                    set,
                    mailbox,
                }
            } else {
                Command::Move {
                    uid: true,
                    set,
                    mailbox,
                }
            })
        }
        "EXPUNGE" => {
            let set = args.set()?;
            args.finish()?;
            Ok(Command::Expunge { uids: Some(set) })
        }
        _ => bad("unknown UID command"),
    }
}

pub fn parse_command(tokens: &[Tok], limits: &Limits) -> Parsed<Command> {
    let Some(Tok::Atom(name)) = tokens.first() else {
        return bad("a command is expected");
    };
    let name = name.to_ascii_uppercase();
    let mut args = Args {
        toks: tokens,
        pos: 1,
        limits,
    };
    match name.as_str() {
        "CAPABILITY" => no_args(&args, Command::Capability),
        "NOOP" => no_args(&args, Command::Noop),
        "LOGOUT" => no_args(&args, Command::Logout),
        "STARTTLS" => no_args(&args, Command::StartTls),
        "CHECK" => no_args(&args, Command::Check),
        "IDLE" => no_args(&args, Command::Idle),
        "CLOSE" => no_args(&args, Command::Close),
        "UNSELECT" => no_args(&args, Command::Unselect),
        "NAMESPACE" => no_args(&args, Command::Namespace),
        "EXPUNGE" => no_args(&args, Command::Expunge { uids: None }),
        "FETCH" => parse_fetch(&mut args, false),
        "STORE" => parse_store(&mut args, false),
        "SEARCH" => parse_search(&mut args, false),
        "COPY" | "MOVE" => {
            let set = args.set()?;
            let mailbox = args.mailbox()?;
            args.finish()?;
            Ok(if name == "COPY" {
                Command::Copy {
                    uid: false,
                    set,
                    mailbox,
                }
            } else {
                Command::Move {
                    uid: false,
                    set,
                    mailbox,
                }
            })
        }
        "UID" => {
            let inner = args.atom()?.to_ascii_uppercase();
            parse_uid_command(&inner, &mut args)
        }
        other => mailbox_command(other, &mut args),
    }
}
