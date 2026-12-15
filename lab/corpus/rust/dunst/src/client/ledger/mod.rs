use crate::primitives::valid_project;
use std::{collections::BTreeMap, fs, io::ErrorKind};

const PATH: &str = "hours.tsv";
const INVALID: &str = "invalid ledger";

#[derive(Default)]
pub(crate) struct Sheet {
    pub(crate) active: Option<String>,
    pub(crate) totals: BTreeMap<String, u64>,
}

pub(crate) fn read() -> Result<Sheet, &'static str> {
    let text = match fs::read_to_string(PATH) {
        Ok(text) => text,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(Sheet::default()),
        Err(_) => return Err("cannot read ledger"),
    };
    let mut sheet = Sheet::default();
    for (index, line) in text.lines().enumerate() {
        if index == 0
            && let Some(name) = line.strip_prefix('@')
        {
            if !valid_project(name) {
                return Err(INVALID);
            }
            sheet.active = Some(name.to_owned());
            continue;
        }
        let (name, value) = line.split_once('\t').ok_or(INVALID)?;
        let minutes = value.parse::<u64>().map_err(|_| INVALID)?;
        if !valid_project(name)
            || minutes == 0
            || sheet.totals.insert(name.to_owned(), minutes).is_some()
        {
            return Err(INVALID);
        }
    }
    Ok(sheet)
}

pub(crate) fn update(
    change: impl FnOnce(&mut Sheet) -> Result<String, &'static str>,
) -> Result<String, &'static str> {
    let mut sheet = read()?;
    let result = change(&mut sheet)?;
    let mut text = String::new();
    if let Some(name) = &sheet.active {
        text.push_str(&format!("@{name}\n"));
    }
    for (name, minutes) in &sheet.totals {
        text.push_str(&format!("{name}\t{minutes}\n"));
    }
    let temp = format!("{PATH}.tmp");
    fs::write(&temp, text)
        .and_then(|()| fs::rename(temp, PATH))
        .map_err(|_| "cannot save ledger")?;
    Ok(result)
}
