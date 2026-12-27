package local.echoagent

import android.content.Intent
import android.os.SystemClock
import android.util.Log
import androidx.test.platform.app.InstrumentationRegistry
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import java.nio.LongBuffer
import java.nio.FloatBuffer
import org.junit.Test
import org.junit.Assert.*

class MobileTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    @Test fun shareAndSelection() {
        for ((action, extra) in listOf(Intent.ACTION_SEND to Intent.EXTRA_TEXT,
            Intent.ACTION_PROCESS_TEXT to Intent.EXTRA_PROCESS_TEXT)) {
            val intent = Intent(instrumentation.targetContext, MainActivity::class.java)
                .setAction(action).setType("text/plain").putExtra(extra, "https://example.org")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val activity = instrumentation.startActivitySync(intent)
            instrumentation.waitForIdleSync()
            assertTrue(activity is MainActivity)
            assertTrue(activity.window.decorView.isShown)
            instrumentation.runOnMainSync { activity.finish() }
            instrumentation.waitForIdleSync()
        }
    }

    @Test fun piperWithFixedPhonemes() {
        val assets = instrumentation.context.assets
        val ids = assets.open("input.txt").bufferedReader().use { it.readText() }.split(",").map { it.toLong() }.toLongArray()
        val model = assets.open("piper.onnx").use { it.readBytes() }
        val env = OrtEnvironment.getEnvironment()
        val inputs = mapOf(
            "input" to OnnxTensor.createTensor(env, LongBuffer.wrap(ids), longArrayOf(1, ids.size.toLong())),
            "input_lengths" to OnnxTensor.createTensor(env, LongBuffer.wrap(longArrayOf(ids.size.toLong())), longArrayOf(1)),
            "scales" to OnnxTensor.createTensor(env, FloatBuffer.wrap(floatArrayOf(.667f, 1f, .8f)), longArrayOf(3))
        )
        try {
            OrtSession.SessionOptions().use { options ->
                options.setIntraOpNumThreads(1)
                val start = SystemClock.elapsedRealtime()
                env.createSession(model, options).use { session ->
                    val loaded = SystemClock.elapsedRealtime()
                    session.run(inputs).use { result ->
                        val elapsed = SystemClock.elapsedRealtime() - loaded
                        val samples = (result[0] as OnnxTensor).floatBuffer
                        assertTrue(samples.remaining() > 16000)
                        val count = samples.remaining()
                        var peak = 0f
                        while (samples.hasRemaining()) peak = maxOf(peak, kotlin.math.abs(samples.get()))
                        assertTrue(peak.isFinite() && peak > 0.001f)
                        Log.i("EchoBenchmark", "loadMs=${loaded-start} synthesisMs=$elapsed audioSamples=$count rate=16000")
                    }
                }
            }
        } finally { inputs.values.forEach { it.close() } }
    }
}
