function handleSheetEdit(event) {
  if (!event || !event.range) {
    return;
  }

  const properties = PropertiesService.getScriptProperties();
  const targetSheetName = requireProperty_(properties, 'SHEET_NAME');
  const editedSheetName = event.range.getSheet().getName();

  if (editedSheetName !== targetSheetName) {
    return;
  }

  dispatchWorkflow_({
    reason: 'sheet-edited',
    sheetName: editedSheetName,
    changedRange: event.range.getA1Notation(),
    editedAt: new Date().toISOString()
  });
}

function testDispatch() {
  dispatchWorkflow_({
    reason: 'manual-test',
    sheetName: 'manual-test',
    changedRange: 'A1',
    editedAt: new Date().toISOString()
  });
}

function installEditTrigger() {
  const properties = PropertiesService.getScriptProperties();
  const spreadsheetId = requireProperty_(properties, 'SHEET_ID');

  ScriptApp.getProjectTriggers()
    .filter(function (trigger) {
      return trigger.getHandlerFunction() === 'handleSheetEdit';
    })
    .forEach(function (trigger) {
      ScriptApp.deleteTrigger(trigger);
    });

  ScriptApp.newTrigger('handleSheetEdit')
    .forSpreadsheet(spreadsheetId)
    .onEdit()
    .create();
}

function dispatchWorkflow_(event) {
  const properties = PropertiesService.getScriptProperties();
  const owner = requireProperty_(properties, 'GITHUB_OWNER');
  const repository = requireProperty_(properties, 'GITHUB_REPO');
  const workflow = requireProperty_(properties, 'GITHUB_WORKFLOW');
  const ref = requireProperty_(properties, 'GITHUB_REF');
  const token = requireProperty_(properties, 'GITHUB_TOKEN');
  const url =
    'https://api.github.com/repos/' +
    encodeURIComponent(owner) +
    '/' +
    encodeURIComponent(repository) +
    '/actions/workflows/' +
    encodeURIComponent(workflow) +
    '/dispatches';

  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'X-GitHub-Api-Version': '2026-03-10'
    },
    payload: JSON.stringify({
      ref: ref,
      inputs: {
        reason: event.reason,
        sheet_name: event.sheetName,
        changed_range: event.changedRange,
        edited_at: event.editedAt
      }
    }),
    muteHttpExceptions: true
  });
  const status = response.getResponseCode();

  if (status < 200 || status >= 300) {
    throw new Error(
      'GitHub workflow dispatch failed: ' +
        status +
        ' ' +
        response.getContentText()
    );
  }
}

function requireProperty_(properties, key) {
  const value = properties.getProperty(key);

  if (!value) {
    throw new Error('Missing Script Property: ' + key);
  }

  return value;
}
