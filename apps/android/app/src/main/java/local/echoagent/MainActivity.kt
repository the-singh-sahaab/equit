package local.echoagent

import android.content.ComponentName
import android.content.Intent
import android.content.ServiceConnection
import android.os.Bundle
import android.os.IBinder
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.lifecycle.ViewModel
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

class Preview : ViewModel() {
    var text by mutableStateOf("")
}

class MainActivity : ComponentActivity() {
    private val preview by viewModels<Preview>()
    private var source: String
        get() = preview.text
        set(value) { preview.text = value }
    private var notice by mutableStateOf("")
    private var service by mutableStateOf<SpeechService?>(null)
    private val connection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName, binder: IBinder) {
            service = (binder as SpeechService.Local).service
        }
        override fun onServiceDisconnected(name: ComponentName) { service = null }
    }
    private fun receive(incoming: Intent) {
        val field = when (incoming.action) {
            Intent.ACTION_SEND -> Intent.EXTRA_TEXT
            Intent.ACTION_PROCESS_TEXT -> Intent.EXTRA_PROCESS_TEXT
            else -> return
        }
        val value = runCatching { accepted(incoming.type, incoming.getCharSequenceExtra(field)?.toString()) }.getOrNull()
        if (value == null) { notice = "Share plain text up to $LIMIT characters."; return }
        if (service?.active == true) service?.stop()
        source = value
        notice = "Shared text. Review before listening."
        incoming.removeExtra(field)
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receive(intent)
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (savedInstanceState == null) receive(intent)
        bindService(Intent(this, SpeechService::class.java).setAction("local.echoagent.BIND"), connection, BIND_AUTO_CREATE)
        setContent {
            MaterialTheme(colorScheme = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme()) {
                Surface(Modifier.fillMaxSize()) {
                    Column(Modifier.safeDrawingPadding().verticalScroll(rememberScrollState()).padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        Text("EchoAgent", style = MaterialTheme.typography.headlineLarge)
                        Text("Private session · English system speech")
                        Text("Temporary audio is removed on stop or next startup. Swiping the app away stops playback.")
                        OutlinedTextField(source, {
                            if (it.length <= LIMIT) {
                                if (service?.active == true) service?.stop()
                                source = it
                                notice = ""
                            } else notice = "Paste up to $LIMIT characters."
                        }, Modifier.fillMaxWidth().height(238.dp), label = { Text("Paste a response") })
                        if (notice.isNotEmpty()) Text(notice)
                        if (linkOnly(source)) Text("This is a link. Listen reads the address only. Paste the actual response to hear its contents.")
                        val local = service
                        Text(local?.status ?: "Connecting…")
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(enabled = local?.ready == true && source.isNotBlank(), onClick = {
                                if (local != null) when {
                                    !local.active -> local.listen(source)
                                    local.speaking -> local.player.pause()
                                    else -> local.player.play()
                                }
                            }) { Text(if (local?.active != true) "Listen" else if (local.speaking) "Pause" else "Resume") }
                            OutlinedButton(onClick = { local?.stop() }) { Text("Stop") }
                            TextButton(onClick = { local?.stop(); source = ""; notice = "" }) { Text("Clear") }
                        }
                        var speed by remember { mutableFloatStateOf(1f) }
                        Text("Speed $speed×")
                        Slider(speed, { speed = it; local?.player?.setPlaybackSpeed(it) }, valueRange = .5f..3f, steps = 9)
                    }
                }
            }
        }
    }
    override fun onDestroy() {
        unbindService(connection)
        super.onDestroy()
    }
}
