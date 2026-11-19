const URL_IN_TEXT =
  /(?:https?:\/\/)?(?:www\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+(?:\/[^\s<>"']*)?/i;

function parse(raw) {
  const trimmed = raw.trim();
  const match = trimmed.match(URL_IN_TEXT);
  let candidate = (match?.[0] ?? trimmed).trim();
  candidate = candidate.replace(/[<>"']+/g, '').replace(/[),.;]+$/g, '');
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  try {
    const u = new URL(candidate);
    console.log('OK', u.href);
  } catch (e) {
    console.log('FAIL', raw, e.message);
  }
}

parse('https://www.teknosa.com/apple-iphone-15-p-125078890');
parse('www.teknosa.com/urun/test');
parse('teknosa.com/x');
parse('Bakın: https://www.teknosa.com/foo-bar-p-1');
