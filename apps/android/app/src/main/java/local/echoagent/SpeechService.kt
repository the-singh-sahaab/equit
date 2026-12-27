package local.echoagent

import android.content.Intent
import android.os.Binder
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import java.io.File

class SpeechService : MediaSessionService() {
    inner class Local : Binder() { val service get() = this@SpeechService }
    override fun onBind(intent: Intent?) =
        if (intent?.action == "local.echoagent.BIND") Local() else super.onBind(intent)
    private lateinit var session: MediaSession
    private lateinit var speech: TextToSpeech
    lateinit var player: ExoPlayer
        private set
    private val main = Handler(Looper.getMainLooper())
    private val folder get() = File(cacheDir, "narration")
    private var generation = 0
    private var next = 0
    private var writing = false
    private var chunks = emptyList<String>()
    var ready by mutableStateOf(false)
        private set
    private val unavailable = "Install an offline English system voice, then reopen EchoAgent."
    var status by mutableStateOf("Checking offline English voices…")
        private set
    var speaking by mutableStateOf(false)
        private set
    var active by mutableStateOf(false)
        private set
    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

    override fun onCreate() {
        super.onCreate()
        folder.mkdirs()
        clean()
        player = ExoPlayer.Builder(this).build().apply {
            setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH).build(), true)
            setHandleAudioBecomingNoisy(true)
            addListener(object : Player.Listener {
                override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
                    speaking = playWhenReady
                }
                override fun onMediaItemTransition(item: MediaItem?, reason: Int) {
                    if (item == null) return
                    main.post {
                        if (!active || player.currentMediaItem != item) return@post
                        while (player.currentMediaItemIndex > 1) {
                            val old = player.getMediaItemAt(0)
                            player.removeMediaItem(0)
                            File(folder, old.mediaId).delete()
                        }
                        pump()
                    }
                }
                override fun onPlaybackStateChanged(state: Int) {
                    if (state == Player.STATE_ENDED && next == chunks.size && !writing && active) {
                        main.post { if (active && player.playbackState == Player.STATE_ENDED) stop("Finished.") }
                    }
                }
                override fun onPlayerError(error: PlaybackException) {
                    main.post { stop("Audio playback failed. Try Listen again.") }
                }
            })
        }
        session = MediaSession.Builder(this, player).build()
        speech = TextToSpeech(this) { result ->
            main.post {
                val voice = if (result == TextToSpeech.SUCCESS) speech.voices?.filter {
                    it.locale.language == "en" && !it.isNetworkConnectionRequired &&
                        TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty()
                }?.maxByOrNull { it.quality } else null
                ready = voice != null && speech.setVoice(voice) == TextToSpeech.SUCCESS
                status = if (ready) "Local English voice ready." else unavailable
            }
        }
        speech.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String) = Unit
            override fun onDone(id: String) { main.post { complete(id) } }
            @Deprecated("Android TTS callback")
            override fun onError(id: String) { main.post {
                if (id.startsWith("$generation-")) stop("Speech failed. Check the installed offline voice.")
            } }
        })
    }
    private fun clean() { folder.listFiles()?.forEach { it.delete() } }
    fun stop(message: String = "Stopped.") {
        generation++
        active = false
        speech.stop()
        player.stop()
        player.clearMediaItems()
        player.playWhenReady = false
        chunks = emptyList()
        writing = false
        next = 0
        clean()
        if (ready) status = message
    }
    fun listen(text: String) {
        if (!ready) { status = unavailable; return }
        stop("Preparing speech…")
        chunks = passages(naturalReading(text)).filter { it.isNotBlank() }
        if (chunks.isEmpty()) { status = "No words to read. Try another response."; return }
        active = true
        player.playWhenReady = true
        pump()
    }
    private fun pump() {
        if (!active || writing || next >= chunks.size ||
            player.mediaItemCount - player.currentMediaItemIndex >= 4) return
        val id = "$generation-$next.wav"
        writing = true
        if (speech.synthesizeToFile(chunks[next], Bundle(), File(folder, id), id) != TextToSpeech.SUCCESS)
            stop("Could not prepare speech. Check system voice settings.")
    }
    private fun complete(id: String) {
        val file = File(folder, id)
        if (id != "$generation-$next.wav" || !active) { file.delete(); return }
        if (file.length() < 45L) { stop("Empty speech file. Try another system voice."); return }
        writing = false
        next++
        val ended = player.playbackState == Player.STATE_ENDED
        player.addMediaItem(MediaItem.Builder().setUri(android.net.Uri.fromFile(file)).setMediaId(id)
            .setMediaMetadata(MediaMetadata.Builder().setTitle("Private narration").build()).build())
        if (ended) player.seekToDefaultPosition(player.mediaItemCount - 1)
        if (player.playbackState == Player.STATE_IDLE || ended) player.prepare()
        status = "Prepared $next of ${chunks.size} passages."
        pump()
    }
    override fun onTaskRemoved(rootIntent: Intent?) {
        stop()
        stopSelf()
    }
    override fun onDestroy() {
        stop()
        main.removeCallbacksAndMessages(null)
        speech.shutdown()
        session.release()
        player.release()
        super.onDestroy()
    }
}
