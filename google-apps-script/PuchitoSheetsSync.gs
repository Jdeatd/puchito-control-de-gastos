/**
 * Puchito — Control de Gastos
 * Sincronización en vivo con Google Sheets (sin Google Cloud Console ni tokens que expiren).
 *
 * Pasos (una sola vez):
 * 1. Crea una hoja nueva en Google Sheets.
 * 2. Menú Extensiones -> Apps Script.
 * 3. Borra el código que aparece, pega este archivo y guarda (Ctrl+S).
 * 4. Botón "Implementar" -> "Nueva implementación".
 *    - Tipo: Aplicación web
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier persona
 * 5. Copia la URL terminada en /exec y pégala en Puchito -> Historial -> Google Sheets.
 */

function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return jsonOut({
    ok: true,
    name: ss.getName(),
    sheetUrl: ss.getUrl(),
  });
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var eurFmt = '#,##0.00" €"';

    var budget = payload.budget || { pct_fixed: 50, pct_leisure: 30, pct_savings: 20 };
    var incomes = payload.incomes || [];
    var expenses = payload.expenses || [];
    var corkNotes = payload.corkNotes || [];
    var monthTitle = payload.monthTitle || payload.monthKey || '';

    var totalIncome = 0;
    for (var i = 0; i < incomes.length; i++) totalIncome += Number(incomes[i].amount || 0);

    var fixedActual = 0;
    var leisureActual = 0;
    var savingsActual = 0;
    var totalBudget = 0;
    var totalActual = 0;
    for (var j = 0; j < expenses.length; j++) {
      var exp = expenses[j];
      var act = Number(exp.actual_amount || 0);
      totalBudget += Number(exp.budget_amount || 0);
      totalActual += act;
      if (exp.category === 'fixed' || exp.category === 'debt') fixedActual += act;
      else if (exp.category === 'leisure') leisureActual += act;
      else if (exp.category === 'savings') savingsActual += act;
    }

    // 1. Resumen 50-30-20
    var wsSummary = getOrCreateSheet(ss, 'Resumen 50-30-20');
    wsSummary.clear();
    var summaryRows = [
      ['Puchito — Control de Gastos', monthTitle, '', 'Actualizado:', new Date().toLocaleString('es-ES')],
      [],
      ['Concepto', 'Porcentaje (%)', 'Ideal (€)', 'Real (€)', 'Diferencia (€)'],
      ['Ingresos totales', 100, totalIncome, totalIncome, '=C4-D4'],
      ['Gastos fijos (+ deudas)', budget.pct_fixed, round2(totalIncome * budget.pct_fixed / 100), fixedActual, '=C5-D5'],
      ['Ocio y gustos', budget.pct_leisure, round2(totalIncome * budget.pct_leisure / 100), leisureActual, '=C6-D6'],
      ['Ahorros', budget.pct_savings, round2(totalIncome * budget.pct_savings / 100), savingsActual, '=C7-D7'],
      [],
      ['Total presupuestado (€)', '', totalBudget, '', ''],
      ['Total gastado real (€)', '', '', totalActual, ''],
      ['Queda por gastar (€)', '', '', totalIncome - totalActual, ''],
    ];
    wsSummary.getRange(1, 1, summaryRows.length, 5).setValues(summaryRows);
    styleHeader(wsSummary, 3, 5, '#4A3F73');
    wsSummary.getRange(1, 1, 1, 2).setFontWeight('bold').setFontSize(13);
    wsSummary.getRange(4, 3, 4, 3).setNumberFormat(eurFmt);
    wsSummary.getRange(9, 3, 3, 2).setNumberFormat(eurFmt);
    wsSummary.getRange(11, 1, 1, 4).setFontWeight('bold').setBackground('#D5EFE3');
    wsSummary.autoResizeColumns(1, 5);

    // 2. Gastos
    var wsExpenses = getOrCreateSheet(ss, 'Gastos');
    wsExpenses.clear();
    var expRows = [['Mes', 'Pagado', 'Concepto', 'Categoría', 'Presupuesto (€)', 'Real (€)', 'Diferencia (€)', 'Mensual', 'Día', 'Notas']];
    for (var k = 0; k < expenses.length; k++) {
      var r = k + 2;
      var ex = expenses[k];
      expRows.push([
        ex.month_key || payload.monthKey || '',
        ex.is_paid ? 'Sí' : 'No',
        ex.title || '',
        catLabel(ex.category),
        Number(ex.budget_amount || 0),
        Number(ex.actual_amount || 0),
        '=E' + r + '-F' + r,
        ex.is_recurring ? 'Sí' : 'No',
        ex.due_day || '',
        ex.note || '',
      ]);
    }
    wsExpenses.getRange(1, 1, expRows.length, 10).setValues(expRows);
    styleHeader(wsExpenses, 1, 10, '#8A4842');
    if (expenses.length > 0) {
      wsExpenses.getRange(2, 5, expenses.length, 3).setNumberFormat(eurFmt);
    }
    wsExpenses.autoResizeColumns(1, 10);

    // 3. Ingresos
    var wsIncomes = getOrCreateSheet(ss, 'Ingresos');
    wsIncomes.clear();
    var incRows = [['Mes', 'Concepto', 'Monto (€)', 'Día de cobro']];
    for (var m = 0; m < incomes.length; m++) {
      var inc = incomes[m];
      incRows.push([
        inc.month_key || payload.monthKey || '',
        inc.label || '',
        Number(inc.amount || 0),
        inc.day_of_month || '',
      ]);
    }
    wsIncomes.getRange(1, 1, incRows.length, 4).setValues(incRows);
    styleHeader(wsIncomes, 1, 4, '#3B5E94');
    if (incomes.length > 0) {
      wsIncomes.getRange(2, 3, incomes.length, 1).setNumberFormat(eurFmt);
    }
    wsIncomes.autoResizeColumns(1, 4);

    // 4. Metas y notas
    var wsGoals = getOrCreateSheet(ss, 'Metas');
    wsGoals.clear();
    var goalRows = [['Tipo', 'Título', 'Detalle', 'Actual (€)', 'Objetivo (€)', 'Progreso (%)']];
    for (var n = 0; n < corkNotes.length; n++) {
      var gn = corkNotes[n];
      var isGoal = gn.kind === 'goal';
      var cur = Number(gn.current_amount || 0);
      var tgt = Number(gn.target_amount || 0);
      var pct = isGoal && tgt > 0 ? Math.min(100, Math.round((cur / tgt) * 100)) : '';
      goalRows.push([
        isGoal ? 'Meta de ahorro' : 'Recordatorio',
        gn.title || '',
        gn.body || '',
        isGoal ? cur : '',
        isGoal ? tgt : '',
        pct,
      ]);
    }
    wsGoals.getRange(1, 1, goalRows.length, 6).setValues(goalRows);
    styleHeader(wsGoals, 1, 6, '#2E7555');
    if (corkNotes.length > 0) {
      wsGoals.getRange(2, 4, corkNotes.length, 2).setNumberFormat(eurFmt);
    }
    wsGoals.autoResizeColumns(1, 6);

    return jsonOut({
      ok: true,
      sheetUrl: ss.getUrl(),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return jsonOut({
      ok: false,
      error: String(err),
    });
  }
}

function getOrCreateSheet(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

function styleHeader(sheet, row, cols, hex) {
  sheet
    .getRange(row, 1, 1, cols)
    .setBackground(hex)
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
}

function catLabel(cat) {
  if (cat === 'fixed') return 'Gastos fijos';
  if (cat === 'leisure') return 'Ocio';
  if (cat === 'savings') return 'Ahorros';
  if (cat === 'debt') return 'Deudas';
  return cat || '';
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
