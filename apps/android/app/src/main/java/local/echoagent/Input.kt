package local.echoagent

import java.text.BreakIterator
import java.util.Locale

const val LIMIT = 150_000
fun accepted(mime: String?, value: String?) =
    value?.takeIf { mime == "text/plain" && it.isNotBlank() && it.length <= LIMIT }
fun linkOnly(value: String) = Regex("(?i)https?://\\S+").matches(value.trim())

private val link = Regex("""!?\[([^\[\]\n]*)]\([^)\n]*\)""")
private val prefix = Regex("""^(?:>\s*)*(?:#{1,6}\s+|[-*+•]\s+)?""")
private val divider = Regex("""[-*_~]{3,}|(?=[|:-]*\|)[|:-]+""")
private val emphasis = Regex("""(?<![\p{L}\p{N}*_~])(?:\*{1,3}|_{1,3}|~~)(?=[^\s*_~])|(?<=[^\s*_~])(?:\*{1,3}|_{1,3}|~~)(?![\p{L}\p{N}*_~])""")
private val power = Regex("""(\w)\s*\*\*\s*(?=\w)""")
private val arrow = Regex("""\s*[→➜➝➡⇒]""")
private val times = Regex("""(\d)\s*\*\s*(?=\d)""")
private val spacing = Regex("""\s+""")

fun naturalReading(text: String): String {
    var fence = ""
    return text.lineSequence().mapNotNull { raw ->
        val line = raw.trim()
        if (fence.isNotEmpty()) {
            if (!line.startsWith(fence)) return@mapNotNull line
            fence = ""
            return@mapNotNull null
        }
        if (line.startsWith("```") || line.startsWith("~~~")) {
            fence = line.takeWhile { it == line.first() }
            return@mapNotNull null
        }
        if (line.replace(spacing, "").matches(divider)) return@mapNotNull null
        line.replace(prefix, "").replace(link, "$1").replace(emphasis, "")
            .replace(power, "$1 to the power of ").replace(arrow, ", ")
            .replace("×", " times ").replace("÷", " divided by ").replace("−", " minus ")
            .replace("≤", " less than or equal to ").replace("≥", " greater than or equal to ")
            .replace("`", "").replace(times, "$1 times ").trim('|').trim()
            .replace(" | ", ", ").replace(spacing, " ")
            .replaceFirst(Regex("^Here is "), "Here's ")
            .replaceFirst(Regex("^You are "), "You're ")
            .replaceFirst(Regex("^It is "), "It's ")
            .takeIf { it.isNotBlank() }
    }.joinToString("\n")
}

fun passages(text: String): List<String> = buildList {
    val iterator = BreakIterator.getSentenceInstance(Locale.US)
    iterator.setText(text)
    var start = iterator.first()
    var end = iterator.next()
    while (end != BreakIterator.DONE) {
        while (end - start > 240) {
            val space = text.lastIndexOf(' ', start + 239)
            var split = if (space > start) space + 1 else start + 240
            if (text[split].isLowSurrogate()) split--
            add(text.substring(start, split))
            start = split
        }
        add(text.substring(start, end))
        start = end
        end = iterator.next()
    }
}
