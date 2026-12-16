#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Reply {
    pub code: u16,
    pub status: &'static str,
    pub text: String,
}

impl Reply {
    pub fn new(code: u16, status: &'static str, text: impl Into<String>) -> Self {
        Self {
            code,
            status,
            text: text.into(),
        }
    }

    pub fn write(&self, out: &mut Vec<u8>) {
        let text: String = self
            .text
            .chars()
            .map(|c| if c.is_control() { ' ' } else { c })
            .collect();
        out.extend_from_slice(format!("{} {} {}\r\n", self.code, self.status, text).as_bytes());
    }

    pub const fn closes(&self) -> bool {
        self.code == 221 || self.code == 421
    }

    pub const fn is_positive(&self) -> bool {
        self.code < 400
    }
}

pub fn write_multiline(out: &mut Vec<u8>, code: u16, lines: &[String]) {
    for (index, line) in lines.iter().enumerate() {
        let separator = if index + 1 == lines.len() { ' ' } else { '-' };
        out.extend_from_slice(format!("{code}{separator}{line}\r\n").as_bytes());
    }
}

pub fn ok() -> Reply {
    Reply::new(250, "2.0.0", "OK")
}

pub fn bad_sequence() -> Reply {
    Reply::new(503, "5.5.1", "Bad sequence of commands")
}

pub fn syntax() -> Reply {
    Reply::new(501, "5.5.4", "Syntax error in parameters or arguments")
}

pub fn unknown() -> Reply {
    Reply::new(500, "5.5.1", "Command not recognized")
}

pub fn not_implemented() -> Reply {
    Reply::new(502, "5.5.1", "Command not implemented")
}

pub fn shutting_down() -> Reply {
    Reply::new(421, "4.3.2", "Service shutting down")
}

pub fn temporary() -> Reply {
    Reply::new(451, "4.3.0", "Local error in processing, try again later")
}
