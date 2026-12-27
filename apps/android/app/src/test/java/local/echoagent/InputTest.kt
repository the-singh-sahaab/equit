package local.echoagent

import org.junit.Assert.*
import org.junit.Test

class InputTest {
    @Test fun spokenMarkdown() {
        val source = "## **Next steps**\n- Here is a *simple* idea, try it.\n---\n2 * 3 = 6"
        assertEquals("Next steps\nHere's a simple idea, try it.\n2 times 3 = 6", naturalReading(source))
        assertEquals("Read the guide.", naturalReading("Read [the guide](https://example.org)."))
        assertEquals("sum(a, b)", naturalReading("```py\nsum(a, b)\n```"))
        assertEquals("Start, Finish\n2 to the power of 3 = 8\n5 times 3", naturalReading("Start → Finish\n* * *\n2**3 = 8\n5 × 3"))
    }
    @Test fun sharing() {
        assertNull(accepted("text/html", "<b>hello</b>"))
        assertNull(accepted("text/plain", " "))
        assertNull(accepted("text/plain", "x".repeat(LIMIT + 1)))
        assertEquals(" hello ", accepted("text/plain", " hello "))
        assertTrue(linkOnly(" https://example.org/a "))
        assertFalse(linkOnly("Read https://example.org"))
    }
    @Test fun exactSpans() {
        val source = "First. Second!\n" + "🧶".repeat(900)
        val chunks = passages(source)
        assertEquals(source, chunks.joinToString(""))
        assertTrue(chunks.all { it.length <= 240 && !it.last().isHighSurrogate() })
    }
}
