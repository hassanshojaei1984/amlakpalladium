(function () {
  "use strict";
  var match = /^\/region-10\/([a-z0-9-]+)\/?$/.exec(location.pathname);
  if (match) {
    var target = "/region-10/" + match[1] + ".html" + location.search + location.hash;
    location.replace(target);
  }
})();
