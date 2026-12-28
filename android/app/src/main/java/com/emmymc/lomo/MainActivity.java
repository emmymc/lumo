package com.emmymc.lomo;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Lomo para Android: abre la app publicada en su propia ventana.
 * Los cambios de la web llegan solos; no hay que volver a instalar.
 */
public class MainActivity extends Activity {
  private static final String URL_APP = "https://emmymc.github.io/lumo/";
  private static final int ESCOGER = 1;

  /* WebView no sabe guardar lo que la página crea (imágenes para compartir, copia de los datos): se lo pasa a guarda() */
  private static final String DESCARGAS =
      "(function(){if(window._lomoD)return;window._lomoD=1;var c=HTMLAnchorElement.prototype.click;" +
      "HTMLAnchorElement.prototype.click=function(){var n=this.download;if(!n||this.href.indexOf('blob:')!==0)return c.call(this);" +
      "fetch(this.href).then(function(r){return r.blob()}).then(function(b){var f=new FileReader();" +
      "f.onload=function(){LomoAndroid.guarda(n,b.type,String(f.result).split(',')[1]||'')};f.readAsDataURL(b)})}})()";

  /* Botón de atrás: primero cierra lo que esté abierto encima */
  private static final String ATRAS =
      "(function(){var d=['dI','dY','dR','dF','dL','dE'].map(function(i){return document.getElementById(i)}).filter(function(x){return x&&x.open})[0];" +
      "if(!d)return 0;if(d.id==='dR'){document.getElementById('rCerrar').click();return 1}" +
      "if(d.id==='dE'&&d.querySelector('[data-e=cierra]').hidden)return 2;d.close();return 1})()";

  private WebView web;
  private ValueCallback<Uri[]> pendientes;

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle estado) {
    super.onCreate(estado);
    web = new WebView(this);
    boolean noche = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    web.setBackgroundColor(noche ? 0xFF191012 : 0xFFFFFCF6);
    setContentView(web);

    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true);
    web.addJavascriptInterface(new Puente(), "LomoAndroid");

    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        String u = r.getUrl().toString();
        if (u.startsWith(URL_APP)) return false;
        afuera(u); // los enlaces de tiendas abren en el navegador
        return true;
      }

      @Override
      public void onPageFinished(WebView v, String u) {
        if (u.startsWith(URL_APP)) v.evaluateJavascript(DESCARGAS, null);
      }

      @Override
      public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) v.loadDataWithBaseURL(null, sinConexion(), "text/html", "utf-8", null);
      }
    });

    /* Portadas y libros. El selector que trae WebView no entiende ".pdf,.epub" ni deja escoger varios */
    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (pendientes != null) pendientes.onReceiveValue(null);
        pendientes = cb;
        List<String> tipos = new ArrayList<>();
        for (String a : p.getAcceptTypes()) for (String t : a.split(",")) if (t.contains("/")) tipos.add(t.trim());
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(tipos.size() == 1 ? tipos.get(0) : "*/*");
        if (tipos.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, tipos.toArray(new String[0]));
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        try {
          startActivityForResult(i, ESCOGER);
        } catch (ActivityNotFoundException e) {
          pendientes = null;
          return false;
        }
        return true;
      }
    });

    if (estado == null || web.restoreState(estado) == null) web.loadUrl(URL_APP);
  }

  @Override
  protected void onSaveInstanceState(Bundle estado) {
    super.onSaveInstanceState(estado);
    web.saveState(estado);
  }

  @Override
  protected void onActivityResult(int codigo, int resultado, Intent datos) {
    if (codigo != ESCOGER || pendientes == null) {
      super.onActivityResult(codigo, resultado, datos);
      return;
    }
    Uri[] r = null;
    if (resultado == RESULT_OK && datos != null) {
      ClipData c = datos.getClipData();
      if (c != null && c.getItemCount() > 0) {
        r = new Uri[c.getItemCount()];
        for (int i = 0; i < r.length; i++) r[i] = c.getItemAt(i).getUri();
      } else if (datos.getData() != null) r = new Uri[] { datos.getData() };
    }
    pendientes.onReceiveValue(r);
    pendientes = null;
  }

  @Override
  public void onBackPressed() {
    web.evaluateJavascript(ATRAS, r -> {
      if ("1".equals(r)) return;
      if (!"2".equals(r) && web.canGoBack()) web.goBack();
      else finish();
    });
  }

  private class Puente {
    @JavascriptInterface
    public void guarda(String nombre, String tipo, String base64) {
      boolean imagen = tipo != null && tipo.startsWith("image/");
      boolean ok = false;
      Uri u = null;
      try {
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, nombre);
        if (tipo != null && !tipo.isEmpty()) v.put(MediaStore.MediaColumns.MIME_TYPE, tipo);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, imagen ? "Pictures/Lomo" : "Download");
        u = getContentResolver().insert(imagen ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Base64.decode(base64, Base64.DEFAULT)); }
        ok = true;
      } catch (Exception e) {
        if (u != null) getContentResolver().delete(u, null, null);
      }
      String t = !ok ? "No se pudo guardar. Inténtalo de nuevo." : imagen ? "Guardada en tus fotos" : "Guardado en Descargas";
      runOnUiThread(() -> Toast.makeText(MainActivity.this, t, Toast.LENGTH_LONG).show());
    }
  }

  private void afuera(String u) {
    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u))); }
    catch (ActivityNotFoundException e) { Toast.makeText(this, u, Toast.LENGTH_LONG).show(); }
  }

  private String sinConexion() {
    return "<!DOCTYPE html><html lang='es'><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>" +
        ":root{color-scheme:light dark}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:light-dark(#fffcf6,#191012);color:light-dark(#221a18,#f5eadb);font:17px/1.5 sans-serif;text-align:center;padding:24px;box-sizing:border-box}" +
        "h1{font:400 40px/1.1 serif;margin:0 0 10px}p{margin:0 0 26px}" +
        "a{display:inline-block;border-radius:99px;background:#5c0f1f;color:#fff8ec;padding:12px 28px;text-decoration:none;font:20px serif}</style></head><body><div>" +
        "<h1>Sin conexión</h1><p>Lomo necesita internet para abrir.</p><a href='" + URL_APP + "'>Reintentar</a></div></body></html>";
  }
}
