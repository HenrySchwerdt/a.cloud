import type { CSSProperties, ReactNode } from 'react'
import type { Slide } from '@/types/api'
import { layoutOf, type SlidesModel } from '../model'
import { imageUrl, ShapeView, type CellHooks } from './ShapeView'
import { fillStyle, hexOf } from './style'

type Props = {
  model: SlidesModel
  slide: Slide
  width: number
  mediaUrl: (part: string) => string
  hideTextOf?: string | null
  cells?: CellHooks
  className?: string
  children?: ReactNode
}

export function backgroundOf(model: SlidesModel, slide: Slide, mediaUrl: (part: string) => string): CSSProperties {
  const layout = layoutOf(model, slide.layoutId)
  const style = fillStyle(slide.background ?? layout?.background, model.theme, (src) => imageUrl(src, mediaUrl))
  return style.background || style.backgroundImage ? style : { background: hexOf(model.theme.colors.lt1 ?? '#ffffff') }
}

export function SlideView({ model, slide, width, mediaUrl, hideTextOf = null, cells, className, children }: Props) {
  const unit = width / model.size.cx
  const height = model.size.cy * unit
  const layout = layoutOf(model, slide.layoutId)
  const textColor = hexOf(model.theme.colors.dk1 ?? '#000000')
  const style: CSSProperties = { width, height, ...backgroundOf(model, slide, mediaUrl), fontFamily: model.theme.minorFont }
  return (
    <div className={`relative overflow-hidden ${className ?? ''}`} style={style}>
      {layout?.decor.map((shape) => (
        <ShapeView key={`d${shape.id}`} shape={shape} layout={layout} theme={model.theme} unit={unit} mediaUrl={mediaUrl} textColor={textColor} />
      ))}
      {slide.shapes.filter((shape) => shape.hidden !== true).map((shape) => (
        <ShapeView key={shape.id} shape={shape} layout={layout} theme={model.theme} unit={unit} mediaUrl={mediaUrl} textColor={textColor} hideText={shape.id === hideTextOf} cells={cells} />
      ))}
      {children}
    </div>
  )
}
