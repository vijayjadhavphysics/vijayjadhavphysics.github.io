const form = document.querySelector('.message');
const delivery = document.querySelector('#delivery');
const recipient = 'vijay.jadhav@bkbck.edu.in';
document.querySelector('#draft').addEventListener('click', () => {
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const body = [data.get('message'), '', data.get('name'), data.get('organization'), data.get('email')].join('\r\n');
  location.href = 'mailto:' + recipient + '?subject=Physics%20enquiry&body=' + encodeURIComponent(body);
  delivery.textContent = 'Check the draft and send it in your email app. If it did not open, copy your message to ' + recipient + '.';
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('[type="submit"],button.primary');
  button.disabled = true;
  delivery.textContent = 'Submitting…';
  try {
    const response = await fetch('https://formsubmit.co/ajax/' + recipient, {
      method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'},
      signal: AbortSignal.timeout(20000)
    });
    const result = await response.json();
    if (!response.ok || String(result.success) !== 'true') throw new Error('Submission unconfirmed');
    delivery.textContent = 'FormSubmit accepted your message for delivery.';
    form.reset();
  } catch {
    delivery.textContent = 'Delivery could not be confirmed. Use “Open in my email app” to send your message directly.';
  } finally {
    button.disabled = false;
  }
});
