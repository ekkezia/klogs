// An emoji for a section, picked from words in its title (like the categories' emoji on home).
// No match → its number, so a new kind of section still gets a box.
const EMOJI: [RegExp, string][] = [
  [/\bAI\b|agent|prompt/i, "✦"],
  [/goal|aim|why/i, "🎯"],
  [/concept|idea|inspir/i, "💡"],
  [/play(s|ing)? ?(it)?$|how it (plays|works)|gameplay|mechanic|rules/i, "🎮"],
  [/together|co-?op|team|social|people|user/i, "🤝"],
  [/apartment|room|space|house|home|venue|install/i, "🏠"],
  [/system|tech|architecture|build|how it.s made|stack/i, "⚙️"],
  [/process|ideation|iteration|prototyp|sketch/i, "✏️"],
  [/result|outcome|exhibit|show|award/i, "🏆"],
  [/reflect|learn|takeaway|next|future/i, "🪞"],
  [/design|visual|ui|look/i, "🎨"],
  [/sound|audio|music/i, "🔊"],
  [/data|research|study/i, "📊"],
]
export const emojiFor = (title: string, n: number) => EMOJI.find(([re]) => re.test(title))?.[1] ?? String(n).padStart(2, "0")
