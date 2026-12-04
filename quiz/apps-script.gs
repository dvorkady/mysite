// Bound to the "Daily Quiz Scores" Google Sheet. Deploy > New deployment > Web app,
// Execute as: Me, Who has access: Anyone. Paste the /exec URL into SHEET_ENDPOINT in quiz/index.html.
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActive();
  const det = ss.getSheetByName("Questions") || ss.insertSheet("Questions");
  const sum = ss.getSheetByName("Daily") || ss.insertSheet("Daily");
  if (det.getLastRow() === 0) det.appendRow(["Date","#","Area","Topic","Question","Chosen","Answer","Correct"]);
  if (sum.getLastRow() === 0) sum.appendRow(["Date","Score","Total","Percent"]);
  d.rows.forEach(r => det.appendRow([r.date, r.n, r.cat, r.topic, r.q, r.chosen, r.answer, r.correct]));
  sum.appendRow([d.date, d.score, d.total, d.score / d.total]);
  return ContentService.createTextOutput("ok");
}
