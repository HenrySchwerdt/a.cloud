use crate::model::{Chart, ChartAnchor, ChartSeries};
use crate::xml::escape_text;

pub const NS_C: &str = "http://schemas.openxmlformats.org/drawingml/2006/chart";
pub const NS_R: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
pub const NS_A: &str = "http://schemas.openxmlformats.org/drawingml/2006/main";
const SERIES_COLORS: [&str; 4] = ["4F5BD5", "2E9E5B", "E0A030", "7A7A7A"];

fn escaped(text: &str) -> String {
    let mut out = String::new();
    escape_text(text, &mut out);
    out
}

fn series_xml(chart: &Chart, index: usize, series: &ChartSeries) -> String {
    let name = series
        .name
        .as_ref()
        .map(|n| format!("<c:tx><c:v>{}</c:v></c:tx>", escaped(n)))
        .unwrap_or_default();
    let categories = chart
        .categories
        .as_ref()
        .map(|c| {
            format!(
                "<c:cat><c:strRef><c:f>{}</c:f></c:strRef></c:cat>",
                escaped(c)
            )
        })
        .unwrap_or_default();
    let tail = if chart.kind == "line" {
        "<c:smooth val=\"0\"/>"
    } else {
        ""
    };
    let color = SERIES_COLORS[index % SERIES_COLORS.len()];
    let paint = if chart.kind == "line" {
        format!(
            "<c:spPr><a:ln w=\"28575\"><a:solidFill><a:srgbClr val=\"{color}\"/></a:solidFill></a:ln></c:spPr><c:marker><c:symbol val=\"none\"/></c:marker>"
        )
    } else {
        format!(
            "<c:spPr><a:solidFill><a:srgbClr val=\"{color}\"/></a:solidFill></c:spPr><c:invertIfNegative val=\"0\"/>"
        )
    };
    format!(
        "<c:ser><c:idx val=\"{index}\"/><c:order val=\"{index}\"/>{name}{paint}{categories}<c:val><c:numRef><c:f>{}</c:f></c:numRef></c:val>{tail}</c:ser>",
        escaped(&series.values)
    )
}

pub fn chart_xml(chart: &Chart) -> String {
    let sers: String = chart
        .series
        .iter()
        .enumerate()
        .map(|(i, s)| series_xml(chart, i, s))
        .collect();
    let group = if chart.kind == "line" {
        format!(
            "<c:lineChart><c:grouping val=\"standard\"/>{sers}<c:marker val=\"1\"/><c:axId val=\"111\"/><c:axId val=\"222\"/></c:lineChart>"
        )
    } else {
        format!(
            "<c:barChart><c:barDir val=\"col\"/><c:grouping val=\"clustered\"/>{sers}<c:axId val=\"111\"/><c:axId val=\"222\"/></c:barChart>"
        )
    };
    let title = chart
        .title
        .as_ref()
        .map(|t| format!("<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:r><a:t>{}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val=\"0\"/></c:title>", escaped(t)))
        .unwrap_or_default();
    let axis_title = |title: &Option<String>| {
        title
            .as_ref()
            .map(|t| format!("<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:r><a:t>{}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val=\"0\"/></c:title>", escaped(t)))
            .unwrap_or_default()
    };
    let (x_title, y_title) = (axis_title(&chart.x_title), axis_title(&chart.y_title));
    let deleted = if chart.title.is_some() { 0 } else { 1 };
    format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<c:chartSpace xmlns:c=\"{NS_C}\" xmlns:a=\"{NS_A}\" xmlns:r=\"{NS_R}\"><c:chart>{title}<c:autoTitleDeleted val=\"{deleted}\"/><c:plotArea><c:layout/>{group}<c:catAx><c:axId val=\"111\"/><c:scaling><c:orientation val=\"minMax\"/></c:scaling><c:delete val=\"0\"/><c:axPos val=\"b\"/>{x_title}<c:crossAx val=\"222\"/></c:catAx><c:valAx><c:axId val=\"222\"/><c:scaling><c:orientation val=\"minMax\"/></c:scaling><c:delete val=\"0\"/><c:axPos val=\"l\"/>{y_title}<c:crossAx val=\"111\"/></c:valAx></c:plotArea><c:legend><c:legendPos val=\"r\"/></c:legend><c:plotVisOnly val=\"1\"/></c:chart></c:chartSpace>"
    )
}

pub fn anchor_xml(chart: &Chart, rel_id: &str, number: usize) -> String {
    let corner = |tag: &str, a: ChartAnchor| {
        format!(
            "<xdr:{tag}><xdr:col>{}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>{}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:{tag}>",
            a.col, a.row
        )
    };
    format!(
        "<xdr:twoCellAnchor>{}{}<xdr:graphicFrame macro=\"\"><xdr:nvGraphicFramePr><xdr:cNvPr id=\"{}\" name=\"Chart {number}\"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/></xdr:xfrm><a:graphic><a:graphicData uri=\"{NS_C}\"><c:chart xmlns:c=\"{NS_C}\" xmlns:r=\"{NS_R}\" r:id=\"{rel_id}\"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>",
        corner("from", chart.from),
        corner("to", chart.to),
        number + 1
    )
}
