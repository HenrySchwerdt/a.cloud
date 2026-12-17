export type DeckShape = {
  id: string
  name: string
  x: number
  y: number
  w: number
  h: number
  rot: number
  text: string
  placeholder: boolean
  hidden: boolean
  locked: boolean
}

export type DeckSlide = { id: string; name: string; hidden: boolean }

export type DeckView = {
  revision: number
  pages: { w: number; h: number; number: number }[]
  slides: DeckSlide[]
  current: number
  slideSize: { w: number; h: number }
  shapes: DeckShape[]
  selected: string[]
  selectedSlides: string[]
  notes: string
}

export type Point = { x: number; y: number }
