import { winPercent } from '../lib/eval'
import { memo } from 'react'

function EvalBar({ cp }: { cp: number }) {
  const whiteShare = winPercent(cp)

  return (
    <div className="evalbar" aria-hidden="true">
      <div className="evalbar__white" style={{ height: `${whiteShare}%` }} />
      <div className="evalbar__mid" />
    </div>
  )
}

export default memo(EvalBar)
