use crate::common::*;
use acloud_core::Error;
use acloud_core::chat::{Direction, Membership, View};
use serde_json::json;
use sqlx::PgPool;

struct Story {
    s: Setup,
    room: String,
    ann: i64,
    bob: i64,
    carol: i64,
    dave: i64,
    erin: i64,
    marks: Marks,
}

type Marks = Vec<(&'static str, i64)>;

async fn first_stay(s: &Setup, room: &str, (bob, dave): (i64, i64), marks: &mut Marks) {
    marks.push((
        "m1",
        say(s, room, "ann", "m1 before everyone").await.stream_pos,
    ));
    set_state(s, room, "ann", "m.room.topic", json!({"topic": "before"})).await;
    marks.push((
        "invite",
        change_member(s, room, "ann", ("bob", bob), Membership::Invite)
            .await
            .stream_pos,
    ));
    change_member(s, room, "ann", ("dave", dave), Membership::Invite).await;
    marks.push((
        "m2",
        say(s, room, "ann", "m2 while bob is invited")
            .await
            .stream_pos,
    ));
    marks.push((
        "join1",
        change_member(s, room, "bob", ("bob", bob), Membership::Join)
            .await
            .stream_pos,
    ));
    say(s, room, "bob", "m3 bob first stay").await;
    say(s, room, "ann", "m4 bob first stay").await;
    marks.push((
        "leave1",
        change_member(s, room, "bob", ("bob", bob), Membership::Leave)
            .await
            .stream_pos,
    ));
}

async fn away_and_back(s: &Setup, room: &str, (bob, erin): (i64, i64), marks: &mut Marks) {
    say(s, room, "ann", "m5 bob away").await;
    set_state(
        s,
        room,
        "ann",
        "m.room.topic",
        json!({"topic": "while away"}),
    )
    .await;
    say(s, room, "ann", "m6 bob away").await;
    marks.push((
        "join2",
        change_member(s, room, "bob", ("bob", bob), Membership::Join)
            .await
            .stream_pos,
    ));
    say(s, room, "bob", "m7 bob second stay").await;
    marks.push((
        "ban",
        change_member(s, room, "ann", ("bob", bob), Membership::Ban)
            .await
            .stream_pos,
    ));
    say(s, room, "ann", "m8 after the ban").await;
    set_state(
        s,
        room,
        "ann",
        "m.room.topic",
        json!({"topic": "after ban"}),
    )
    .await;
    change_member(s, room, "ann", ("erin", erin), Membership::Ban).await;
}

async fn story(db: PgPool) -> Story {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let carol = user(&s, "carol").await;
    let dave = user(&s, "dave").await;
    let erin = user(&s, "erin").await;
    let room = create_room(&s, "story", ("ann", ann)).await;
    let mut marks = Vec::new();
    first_stay(&s, &room, (bob, dave), &mut marks).await;
    away_and_back(&s, &room, (bob, erin), &mut marks).await;
    Story {
        s,
        room,
        ann,
        bob,
        carol,
        dave,
        erin,
        marks,
    }
}

impl Story {
    fn pos(&self, name: &str) -> i64 {
        self.marks
            .iter()
            .find(|(found, _)| *found == name)
            .unwrap()
            .1
    }

    async fn all(&self, user: i64) -> Vec<String> {
        let timeline = self
            .s
            .cloud
            .chat
            .timeline(&self.room, user, Direction::Forward, None, None, 500)
            .await
            .unwrap();
        bodies(&timeline.events)
    }
}

#[sqlx::test]
async fn a_member_sees_only_the_spans_in_which_they_were_joined(db: PgPool) {
    let st = story(db).await;
    assert_eq!(
        st.all(st.bob).await,
        vec![
            "@bob:chat.example:join",
            "m3 bob first stay",
            "m4 bob first stay",
            "@bob:chat.example:leave",
            "@bob:chat.example:join",
            "m7 bob second stay",
            "@bob:chat.example:ban",
        ]
    );
    let ann_view = st.all(st.ann).await;
    assert!(ann_view.contains(&"m1 before everyone".to_owned()));
    assert!(ann_view.contains(&"m8 after the ban".to_owned()));
    assert!(ann_view.contains(&"m6 bob away".to_owned()));
}

#[sqlx::test]
async fn people_who_never_joined_get_nothing(db: PgPool) {
    let st = story(db).await;
    for outsider in [st.carol, st.dave, st.erin] {
        assert!(st.all(outsider).await.is_empty());
        let backwards =
            st.s.cloud
                .chat
                .timeline(&st.room, outsider, Direction::Backward, None, None, 500)
                .await
                .unwrap();
        assert!(backwards.events.is_empty());
        assert!(matches!(
            st.s.cloud.chat.state(&st.room, outsider).await,
            Err(Error::Forbidden)
        ));
        assert!(matches!(
            st.s.cloud.chat.members(&st.room, outsider, None).await,
            Err(Error::Forbidden)
        ));
        assert!(matches!(
            st.s.cloud
                .chat
                .state_event_for(&st.room, outsider, "m.room.topic", "")
                .await,
            Err(Error::Forbidden)
        ));
    }
    assert_eq!(
        st.s.cloud.chat.view(&st.room, st.carol).await.unwrap(),
        View::Outside
    );
    assert_eq!(
        st.s.cloud.chat.view(&st.room, st.dave).await.unwrap(),
        View::Invited
    );
    assert_eq!(
        st.s.cloud.chat.view(&st.room, st.erin).await.unwrap(),
        View::Outside
    );
    assert!(matches!(
        st.s.cloud.chat.view(&st.room, st.bob).await.unwrap(),
        View::Left { .. }
    ));
    assert_eq!(
        st.s.cloud.chat.view(&st.room, st.ann).await.unwrap(),
        View::Joined
    );
}

#[sqlx::test]
async fn single_events_respect_the_spans(db: PgPool) {
    let st = story(db).await;
    let ids: Vec<(String, i64)> =
        sqlx::query_as("SELECT event_id, stream_pos FROM chat_events WHERE event_type = 'm.room.message' ORDER BY stream_pos")
            .fetch_all(&st.s.db)
            .await
            .unwrap();
    let (m1, _) = &ids[0];
    let (m3, _) = &ids[2];
    let (m8, _) = &ids[7];
    let chat = &st.s.cloud.chat;
    assert!(matches!(
        chat.event(&st.room, st.bob, m1).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        chat.event(&st.room, st.bob, m8).await,
        Err(Error::NotFound)
    ));
    assert!(chat.event(&st.room, st.bob, m3).await.is_ok());
    assert!(matches!(
        chat.event(&st.room, st.carol, m3).await,
        Err(Error::NotFound)
    ));
}

#[sqlx::test]
async fn state_for_a_leaver_is_frozen_at_their_last_event(db: PgPool) {
    let st = story(db).await;
    let chat = &st.s.cloud.chat;
    let topic = chat
        .state_event_for(&st.room, st.bob, "m.room.topic", "")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(topic.content["topic"], "while away");
    let state = chat.state(&st.room, st.bob).await.unwrap();
    let bob_member = state
        .iter()
        .find(|event| event.state_key.as_deref() == Some("@bob:chat.example"))
        .unwrap();
    assert_eq!(bob_member.content["membership"], "ban");
    assert!(state.iter().all(|event| event.stream_pos <= st.pos("ban")));
    let erin_member = state
        .iter()
        .find(|event| event.state_key.as_deref() == Some("@erin:chat.example"));
    assert!(erin_member.is_none());

    let current = chat.state(&st.room, st.ann).await.unwrap();
    let topic = current
        .iter()
        .find(|event| event.event_type == "m.room.topic")
        .unwrap();
    assert_eq!(topic.content["topic"], "after ban");
}

#[sqlx::test]
async fn members_follow_the_viewers_span(db: PgPool) {
    let st = story(db).await;
    let chat = &st.s.cloud.chat;
    let joined = chat
        .members(&st.room, st.ann, Some(Membership::Join))
        .await
        .unwrap();
    assert_eq!(bodies(&joined), vec!["@ann:chat.example:join"]);
    let banned = chat
        .members(&st.room, st.ann, Some(Membership::Ban))
        .await
        .unwrap();
    assert_eq!(banned.len(), 2);
    let invited = chat
        .members(&st.room, st.ann, Some(Membership::Invite))
        .await
        .unwrap();
    assert_eq!(bodies(&invited), vec!["@dave:chat.example:invite"]);
    let as_bob = chat.members(&st.room, st.bob, None).await.unwrap();
    let names: Vec<String> = bodies(&as_bob);
    assert!(names.contains(&"@bob:chat.example:ban".to_owned()));
    assert!(names.contains(&"@ann:chat.example:join".to_owned()));
    assert!(names.iter().all(|name| !name.contains("erin")));
}

#[sqlx::test]
async fn an_invited_user_gets_stripped_state_only(db: PgPool) {
    let st = story(db).await;
    let chat = &st.s.cloud.chat;
    let stripped = chat.stripped_state(&st.room, st.dave).await.unwrap();
    let kinds: Vec<&str> = stripped
        .iter()
        .map(|event| event.event_type.as_str())
        .collect();
    assert!(kinds.contains(&"m.room.create"));
    assert!(kinds.contains(&"m.room.topic"));
    assert!(kinds.contains(&"m.room.member"));
    assert!(
        stripped
            .iter()
            .all(|event| event.event_type != "m.room.message")
    );
    let members: Vec<&str> = stripped
        .iter()
        .filter(|event| event.event_type == "m.room.member")
        .filter_map(|event| event.state_key.as_deref())
        .collect();
    assert_eq!(members.len(), 2);
    assert!(members.contains(&"@dave:chat.example") && members.contains(&"@ann:chat.example"));
    assert!(matches!(
        chat.stripped_state(&st.room, st.carol).await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(
        chat.stripped_state(&st.room, st.bob).await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(
        chat.stripped_state(&st.room, st.ann).await,
        Err(Error::Forbidden)
    ));
}
