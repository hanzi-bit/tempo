import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Tempo] render error', error, info)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="screen">
          <div className="empty">
            <div className="empty__icon">
              <RefreshCw size={20} />
            </div>
            <div className="empty__title">Something went wrong</div>
            <p className="empty__text">
              Tempo hit an unexpected error. Your data is still saved on this
              device.
            </p>
            <div className="empty__actions">
              <button
                className="btn btn--gold btn--sm"
                onClick={() => {
                  this.setState({ error: null })
                  window.location.reload()
                }}
              >
                Reload
              </button>
            </div>
            <pre
              className="mono muted"
              style={{
                marginTop: 16,
                fontSize: 10.5,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                textAlign: 'left',
              }}
            >
              {this.state.error.message}
            </pre>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
