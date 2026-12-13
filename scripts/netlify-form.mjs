import assert from 'node:assert/strict';

// Netlify Forms consumes the registration attributes and serializes the
// remaining opening tag in this order. Keep the full response check strict.
export function expectedContactPage(source) {
  const form = /<form name="estimate-request" method="POST" action="\/" data-netlify="true" netlify-honeypot="website" id="quoteForm" onsubmit="handleForm\(event\)" style="([^"'<>]+)">/;
  assert.match(source, form, 'Contact form registration has changed');
  return source.replace(form, `<form action='/' id='quoteForm' method='POST' name='estimate-request' onsubmit='handleForm(event)' style='$1'>`);
}
