<!doctype html>
<html lang="${locale}" dir="${localeDir}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>${properties.title!'DocFlow Account'}</title>
    <link rel="icon" type="image/svg+xml" href="${resourceUrl}/app/favicon.svg">
    <link rel="stylesheet" href="${resourceUrl}/app/app.css">
    <script type="module" src="${resourceUrl}/app/app.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <noscript>JavaScript is required to use your DocFlow account.</noscript>
    <#-- Same settings Keycloak's own account page gets; the app reads them from here. -->
    <script id="environment" type="application/json">
      {
        "serverBaseUrl": "${serverBaseUrl}",
        "authUrl": "${authUrl}",
        "authServerUrl": "${authServerUrl}",
        "realm": "${realm.name}",
        "clientId": "${clientId}",
        "resourceUrl": "${resourceUrl}",
        "baseUrl": "${baseUrl}",
        "locale": "${locale}",
        "referrerName": "${referrerName!""}",
        "referrerUrl": "${referrer_uri!""}"
      }
    </script>
  </body>
</html>
