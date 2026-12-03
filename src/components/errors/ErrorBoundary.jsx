import { Component } from 'react';
import ErrorFallback from './ErrorFallback';

/**
 * Catches render errors below it. `resetKey` (e.g. the pathname) clears the error
 * when the user navigates away, so one broken page doesn't stick.
 */
export default class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error, info) {
    console.error('[FixWow] UI error', error, info?.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) return <ErrorFallback error={this.state.error} onRetry={this.reset} compact={this.props.compact} />;
    return this.props.children;
  }
}
