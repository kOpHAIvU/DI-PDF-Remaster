// CloudFront Function, runtime cloudfront-js-2.0, event "Viewer request", on the di_pdf_viewer distribution.
// .github/workflows/viewer-deploy.yml publishes this file on every deploy.
//
// Maps a clean URL to the file the static export wrote (STATIC_EXPORT=true, trailingSlash: true):
//   /file/<id>/...   ->  /file/_/...     every file and folder id gets the page built for "_" (STATIC_ROUTE_ID)
//   /files/<id>/...  ->  /files/_/...
//   /some/page       ->  /some/page/index.html
// Ids are letters, digits, "_" and "-". The export's own files (index.txt, __next._tree.txt, ...) contain a dot,
// so /files/index.txt is not taken for a folder.
var DYNAMIC_ROUTE = /^\/(files?)\/[A-Za-z0-9_-]+(\/|$)/;

function handler(event) {
  var request = event.request;
  var uri = request.uri.replace(DYNAMIC_ROUTE, '/$1/_$2');

  if (uri.endsWith('/')) {
    uri += 'index.html';
  } else if (uri.lastIndexOf('.') < uri.lastIndexOf('/')) {
    uri += '/index.html';
  }

  request.uri = uri;
  return request;
}
