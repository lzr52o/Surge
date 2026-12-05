let body = $response.body || '';
const arg = typeof $argument === 'string' ? $argument : '';
if (arg.includes(' -> ')) {
  const [from, to] = arg.split(' -> ');
  body = body.split(from.trim()).join(to.trim());
} else {
  body = '{}';
}
$done({ body });
