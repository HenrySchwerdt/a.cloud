use super::*;

fn new_slide(layout: &str) -> Value {
    json!({
        "id": "n1abc", "layoutId": layout, "hidden": false, "hasTransition": false,
        "background": {"type": "solid", "color": "#FFF2CC"},
        "notes": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Say hello"}]}]},
        "shapes": [
            {"kind": "text", "id": "sh2", "name": "Title 1", "geometry": null, "placeholder": {"type": "title", "idx": null}, "preset": null, "fill": null, "line": null,
             "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Edited in the browser", "bold": true}]}]}},
            {"kind": "text", "id": "sh3", "name": "Box", "geometry": {"x": 1000000, "y": 4000000, "cx": 2000000, "cy": 900000}, "placeholder": null, "preset": "ellipse",
             "fill": {"type": "solid", "color": "#ED7D31"}, "line": null, "text": {"paragraphs": [{"level": 0, "runs": []}]}},
            {"kind": "line", "id": "sh4", "name": "Arrow", "geometry": null, "start": {"x": 4000000, "y": 4200000}, "end": {"x": 6000000, "y": 4600000},
             "line": {"color": "#000000", "width": 2.0}, "head": null, "tail": "triangle"}
        ]
    })
}

#[tokio::test(flavor = "multi_thread")]
async fn an_edited_presentation_saves_reopens_and_maps_new_slide_ids() {
    let mut server = setup_root().await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "presentation", "Deck").await;
    let first = editor(&mut server, id).await;
    assert_eq!(first["kind"], "presentation");
    assert!(first["readOnly"].is_null());

    let mut deck = model(&mut server, id).await;
    assert_eq!(deck["kind"], "presentation");
    let layout = deck["layouts"]
        .as_array()
        .expect("layouts")
        .iter()
        .find(|layout| layout["name"] == "Two Content")
        .expect("two columns")["id"]
        .clone();
    deck["slides"]
        .as_array_mut()
        .expect("slides")
        .push(new_slide(layout.as_str().expect("layout")));

    let (status, saved) = put_model(
        &mut server,
        id,
        first["revision"].as_str().expect("revision"),
        true,
        &deck,
    )
    .await;
    assert_eq!(status, 200, "{saved}");
    assert!(
        saved["idMap"]["n1abc"]
            .as_str()
            .is_some_and(|mapped| mapped.starts_with("sl"))
    );

    let reopened = model(&mut server, id).await;
    let slides = reopened["slides"].as_array().expect("slides");
    assert_eq!(slides.len(), 2);
    assert_eq!(slides[1]["shapes"].as_array().expect("shapes").len(), 3);
    assert_eq!(slides[1]["background"]["color"], "#FFF2CC");
    assert_eq!(
        slides[1]["notes"]["paragraphs"][0]["runs"][0]["text"],
        "Say hello"
    );
    assert_eq!(slides[1]["shapes"][1]["preset"], "ellipse");
    assert_eq!(slides[1]["shapes"][2]["tail"], "triangle");

    let stale = put_model(
        &mut server,
        id,
        first["revision"].as_str().expect("revision"),
        false,
        &deck,
    )
    .await;
    assert_eq!(stale.0, 409);
}

#[tokio::test(flavor = "multi_thread")]
async fn a_viewer_cannot_save_a_presentation_and_a_stranger_cannot_open_it() {
    let mut server = setup_root().await;
    super::corpus::make_member(&server, "bob").await;
    super::corpus::make_member(&server, "eve").await;
    let root = root_id(&mut server).await;
    let id = create_office(&mut server, root, "presentation", "Private deck").await;
    let revision = editor(&mut server, id).await["revision"]
        .as_str()
        .expect("revision")
        .to_owned();
    let deck = model(&mut server, id).await;
    share_folder(&mut server, id, "bob", "viewer").await;

    sign_in(&mut server, "bob").await;
    assert_eq!(editor(&mut server, id).await["readOnly"]["code"], "viewer");
    assert_eq!(model(&mut server, id).await["kind"], "presentation");
    let (status, _) = put_model(&mut server, id, &revision, false, &deck).await;
    assert_eq!(status, 403);

    sign_in(&mut server, "eve").await;
    let (status, _) = server
        .send(Request::get(&format!("/office/{id}/model")))
        .await;
    assert_eq!(status, 404);
    let (status, _) = put_model(&mut server, id, &revision, false, &deck).await;
    assert_eq!(status, 404);
}
