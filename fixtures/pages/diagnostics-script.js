// Fixture for the diagnostics tools: console messages at every level, an uncaught exception, and two requests, run
// when the button is pressed. Nothing here is part of the layer.
function exercise() {
  console.log('diagnostics-log-marker');
  console.info('diagnostics-info-marker');
  console.warn('diagnostics-warn-marker');
  console.error('diagnostics-error-marker');
  console.debug('diagnostics-debug-marker');

  fetch('diagnostics-data.json?token=abc')
    .then(response => response.json())
    .then(data => console.log('diagnostics-data-ok', data.ok));

  fetch('missing.json').then(response => console.log('diagnostics-missing-status', response.status));

  setTimeout(() => {
    throw new Error('diagnostics-exception-marker');
  }, 0);
}

document.getElementById('more').addEventListener('click', exercise);
