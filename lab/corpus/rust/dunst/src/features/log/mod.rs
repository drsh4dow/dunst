use crate::client::ledger;

pub(crate) fn run(args: &[String]) -> Result<String, &'static str> {
    let [value] = args else {
        return Err("usage: log MINUTES");
    };
    let minutes = value
        .parse::<u64>()
        .ok()
        .filter(|&n| n > 0)
        .ok_or("invalid minutes")?;
    ledger::update(|sheet| {
        let name = sheet.active.as_ref().ok_or("select a project first")?;
        let total = sheet.totals.entry(name.clone()).or_default();
        *total = total.checked_add(minutes).ok_or("minutes overflow")?;
        Ok(format!("{name} {total}\n"))
    })
}
