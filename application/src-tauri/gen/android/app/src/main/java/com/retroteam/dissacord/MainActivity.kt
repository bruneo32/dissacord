package com.retroteam.dissacord

import android.view.KeyEvent
import android.webkit.WebView

class MainActivity : TauriActivity() {
  private lateinit var wv: WebView

  override fun onWebViewCreate(webView: WebView) {
    wv = webView
  }

  private val keyEventMap =
          mapOf(
                  KeyEvent.KEYCODE_BACK to "back",
                  KeyEvent.KEYCODE_MENU to "menu",
                  KeyEvent.KEYCODE_SEARCH to "search",
                  KeyEvent.KEYCODE_VOLUME_DOWN to "volume_down",
                  KeyEvent.KEYCODE_VOLUME_UP to "volume_up"
          )

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    val jsCallbackName = keyEventMap[keyCode]

    /* Then asynchronously notify your JS */
    wv.post {
      wv.evaluateJavascript(
              """
              try {
                window.dispatchEvent(new CustomEvent('tauri://$jsCallbackName'));
              } catch(e) { /* ignore */ }
              """.trimIndent(),
                      null
              )
    }

    return true
  }
}
