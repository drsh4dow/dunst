use crate::{client::ledger, primitives::valid_project};

pub(crate) fn run(args: &[String]) -> Result<String, &'static str> {
    let [name] = args else {
        return Err("usage: select PROJECT");
    };
    if !valid_project(name) {
        return Err("invalid project");
    }
    ledger::update(|sheet| {
        sheet.active = Some(name.clone());
        Ok(format!("selected {name}\n"))
    })
}
