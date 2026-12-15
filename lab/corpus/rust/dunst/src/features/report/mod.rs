use crate::client::ledger::{self, Sheet};

fn csv(sheet: Sheet) -> String {
    let mut result = String::from("project,minutes\n");
    for (name, minutes) in sheet.totals {
        result.push_str(&format!("{name},{minutes}\n"));
    }
    result
}

fn summary(sheet: Sheet) -> String {
    let mut result = String::new();
    for (name, minutes) in sheet.totals {
        result.push_str(&format!("{name} {}:{:02}\n", minutes / 60, minutes % 60));
    }
    result
}

pub(crate) fn run(args: &[String]) -> Result<String, &'static str> {
    match args {
        [] => Ok(summary(ledger::read()?)),
        [flag] if flag == "--csv" => Ok(csv(ledger::read()?)),
        _ => Err("usage: report [--csv]"),
    }
}
