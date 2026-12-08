import { describe, expect, it } from "vitest";
import { htmlToText } from "@/lib/research/read";

describe("htmlToText", () => {
  it("decodes numeric, hex and named entities", () => {
    const { text } = htmlToText("<p>It&#x27;s &quot;fine&quot; &amp; done&#39;s &lt;ok&gt;</p>");
    expect(text).toBe(`It's "fine" & done's <ok>`);
  });
  it("does not double-decode escaped entities", () => {
    expect(htmlToText("<p>&amp;lt;b&amp;gt;</p>").text).toBe("&lt;b&gt;");
  });
  it("drops empty list items", () => {
    expect(htmlToText("<ul><li></li><li>Real</li></ul>").text).toBe("- Real");
  });
});
