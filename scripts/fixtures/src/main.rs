//! Small masks with the values the engine gives them, as JSON on stdout.
//! Those that read the photo carry it (`rgb`), and those that use the
//! setlist's lists carry these.

use std::sync::Arc;

use glitchrx_core::collage::Piece;
use glitchrx_core::mask::{Area, Listed, Lists, Mask, Original, Pixels, Reads};
use glitchrx_core::text::Text;
use serde_json::{Value, json};

const W: usize = 48;
const H: usize = 32;

/// A picture with every hue across, dark to light down, and a gray strip.
fn picture() -> Vec<u8> {
    let mut rgb = Vec::with_capacity(W * H * 3);
    for y in 0..H {
        for x in 0..W {
            let light = 40.0 + 190.0 * y as f64 / (H - 1) as f64;
            for k in 0..3 {
                let turn = x as f64 / W as f64 + k as f64 / 3.0;
                let swing = if y % 8 < 2 { 0.0 } else { 0.45 };
                let v = light * (1.0 + swing * (turn * std::f64::consts::TAU).cos());
                rgb.push(v.clamp(0.0, 255.0) as u8);
            }
        }
    }
    rgb
}

fn main() {
    let brush = json!({"shape": "brush", "mode": "add", "stroke": [
        {"size": 0.2, "hardness": 0.3, "points": [0.2, 0.3, 0.5, 0.6, 0.8, 0.4]}]});
    let rect = json!({"shape": "rect", "mode": "add", "center": [0.45, 0.5], "size": [0.4, 0.3], "angle": 20.0});
    let with = |op: &Value, more: Value| {
        let mut op = op.clone();
        for (k, v) in more.as_object().unwrap() {
            op[k] = v.clone();
        }
        op
    };
    let pin = |rgb: [u8; 3], hue: f64, light: f64| {
        let (h, l) = glitchrx_core::mask::bands(rgb);
        json!({"rgb": rgb, "at": [0.5, 0.5], "hue": [h, hue], "light": [l, light]})
    };
    let coat = json!([{"name": "Coat", "op": [rect, with(&brush, json!({"mode": "subtract", "feather": 0.02}))]},
        {"name": "Sky", "invert": true, "op": [{"shape": "mask", "mode": "add", "mask": 1},
            {"shape": "brightness", "mode": "intersect", "low": 0.3, "high": 0.7, "soft": 0.1}]}]);
    let piece = |copies: Value| json!([{"mask": 1, "center": [0.45, 0.5], "copy": copies}]);
    let one = |op: Value| json!({"op": [op]});

    let cases = vec![
        ("grown", one(with(&rect, json!({"grow": 0.05}))), json!([]), json!([])),
        ("grown by part of a pixel, soft", one(with(&brush, json!({"grow": 0.03}))), json!([]), json!([])),
        ("shrunk", one(with(&rect, json!({"grow": -0.045}))), json!([]), json!([])),
        ("shrunk, then feathered", one(with(&brush, json!({"grow": -0.02, "feather": 0.03}))), json!([]), json!([])),
        ("shrunk at the photo's edge", one(json!({"shape": "rect", "mode": "add", "center": [0.0, 0.2], "size": [0.5, 0.6], "grow": -0.05})), json!([]), json!([])),
        ("ellipse", one(json!({"shape": "ellipse", "mode": "add", "center": [0.5, 0.45], "size": [0.7, 0.3], "angle": 25.0})), json!([]), json!([])),
        ("flow, stroke by stroke", one(json!({"shape": "brush", "mode": "add", "stroke": [
            {"size": 0.25, "hardness": 0.6, "flow": 0.35, "points": [0.2, 0.5, 0.8, 0.5]},
            {"size": 0.25, "hardness": 0.6, "flow": 0.35, "points": [0.5, 0.2, 0.5, 0.8]},
            {"size": 0.1, "hardness": 1.0, "flow": 0.5, "erase": true, "points": [0.4, 0.4, 0.7, 0.6]}]})), json!([]), json!([])),
        ("pressure as strength", one(json!({"shape": "brush", "mode": "add", "stroke": [
            {"size": 0.3, "hardness": 0.5, "points": [0.1, 0.5, 0.5, 0.3, 0.9, 0.6], "pressure": [0.1, 1.0, 0.4]}]})), json!([]), json!([])),
        ("pressure as size", one(json!({"shape": "brush", "mode": "add", "stroke": [
            {"size": 0.3, "hardness": 0.8, "points": [0.1, 0.5, 0.5, 0.3, 0.9, 0.6], "pressure": [0.0, 1.0, 0.3], "press": "size"}]})), json!([]), json!([])),
        ("pressure as both, with flow", one(json!({"shape": "brush", "mode": "add", "stroke": [
            {"size": 0.3, "hardness": 0.2, "flow": 0.8, "points": [0.1, 0.5, 0.5, 0.3, 0.9, 0.6], "pressure": [0.2, 1.0, 0.0], "press": "both"}]})), json!([]), json!([])),
        ("a color", one(json!({"shape": "color", "mode": "add", "original": true, "color": [pin([200, 90, 60], 0.08, 0.25)]})), json!([]), json!([])),
        ("two colors and a gray, softened", one(json!({"shape": "color", "mode": "add", "original": true, "feather": 0.02,
            "color": [pin([60, 90, 190], 0.05, 0.2), pin([90, 180, 70], 0.1, 0.1), pin([128, 128, 128], 0.05, 0.15)]})), json!([]), json!([])),
        ("a brightness of the photo", one(json!({"shape": "brightness", "mode": "add", "original": true, "low": 0.4, "high": 0.6, "soft": 0.1})), json!([]), json!([])),
        ("a named mask", one(json!({"shape": "mask", "mode": "add", "mask": 1})), coat.clone(), json!([])),
        ("a named mask in a named mask", one(json!({"shape": "mask", "mode": "add", "mask": 2, "grow": 0.02, "opacity": 0.7})), coat.clone(), json!([])),
        ("a piece's copies", one(json!({"shape": "piece", "mode": "add", "piece": 1})), coat.clone(),
            piece(json!([{"offset": [0.25, -0.125]}, {"offset": [-0.2, 0.2], "scale": 0.6, "angle": 40.0, "flip": true}]))),
        ("a piece's copies and itself", one(json!({"shape": "piece", "mode": "add", "piece": 1, "which": "both", "feather": 0.02})), coat.clone(),
            piece(json!([{"offset": [0.2, 0.1], "scale": 1.5, "angle": 90.0}]))),
        ("a piece where it came from", one(json!({"shape": "piece", "mode": "add", "piece": 1, "which": "original"})), coat.clone(),
            piece(json!([{"offset": [0.2, 0.1]}]))),
        ("letters, with holes and a soft edge", one(json!({"shape": "text", "mode": "add", "words": "**Bo8** &", "font": "young-serif",
            "size": 0.4, "at": [0.05, 0.1], "width": 0.95, "feather": 0.01})), json!([]), json!([])),
    ];

    let rgb = picture();
    let original = Original::new(Area::whole(W, H), rgb.clone());
    let out: Vec<Value> = cases
        .into_iter()
        .map(|(name, mask, masks, pieces)| {
            let m: Mask = serde_json::from_value(mask.clone()).expect(name);
            let listed: Vec<Listed> = serde_json::from_value(masks.clone()).expect(name);
            let pieced: Vec<Piece> = serde_json::from_value(pieces.clone()).expect(name);
            let m = Lists { masks: &listed, pieces: &pieced }.resolve(&m).expect(name);
            let area = Area::whole(W, H);
            let reads = Reads { step: Some(Pixels::new(area, &rgb)), original: Some(Arc::as_ref(&original)) };
            let v = m.render_area(area, reads, &|| false).expect(name);
            let v: Vec<f64> = v.iter().map(|&v| (v as f64 * 1e5).round() / 1e5).collect();
            let mut case = json!({"name": name, "mask": mask, "masks": masks, "pieces": pieces, "values": v});
            // Letters come with their outline, as the app's server gives it.
            if let Ok(t) = serde_json::from_value::<Text>(mask["op"][0].clone()) {
                case["letters"] = json!({"sketch": t.sketch(), "missing": ""});
            }
            case
        })
        .collect();
    println!("{}", json!({"w": W, "h": H, "rgb": rgb, "cases": out}));
}
