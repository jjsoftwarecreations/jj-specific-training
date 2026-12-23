// Los WebView de 2021 todavía no traen `at`. Lo demás lo traduce esbuild al armar la app.
if (![].at)
  for (const tipo of [Array, String])
    Object.defineProperty(tipo.prototype, 'at', {
      value(i) {
        return this[i < 0 ? this.length + i : i];
      },
    });
