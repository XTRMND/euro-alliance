import diploma from '@/assets/stickers/history-diploma.png'
import key from '@/assets/stickers/history-key.png'
import medal from '@/assets/stickers/history-medal.png'
import pennant from '@/assets/stickers/history-pennant.png'
import seedling from '@/assets/stickers/history-seedling.png'

// The History stickers of the Course sticker set (50:274: «History key» 765:232, «History
// diploma» 765:234, «History medal» 765:236, «History seedling» 765:238, and since v0.67.0 «History
// pennant» 936:257, Trello #64), exported once from Figma's image fills at four times the 124px
// they show at. They aren't course topics, so they
// stay out of `stickers` (and of the courses' «Тема» list).

export const historyStickers = { key, diploma, medal, seedling, pennant }
