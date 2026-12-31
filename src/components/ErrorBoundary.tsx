import { Component, type ReactNode } from 'react';
import { STORAGE_KEY } from '../data/seed';

/** Last line of defence: never leave the user on a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; confirming: boolean }> {
  state = { failed: false, confirming: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto mt-16 max-w-md px-4">
        <div className="card space-y-4 p-6 text-center" role="alert">
          <h1 className="text-xl font-bold">Something went wrong</h1>
          <p className="text-sm text-mut">In an emergency call <a href="tel:112" className="font-bold underline">112</a>.</p>
          <button className="btn btn-primary w-full" onClick={() => location.reload()}>Reload</button>
          {this.state.confirming ? (
            <div className="space-y-3 rounded-2xl bg-c p-4 text-left">
              <p className="text-sm font-semibold text-ct">Erase all saved browser data?</p>
              <div className="flex justify-end gap-2">
                <button className="btn btn-soft" onClick={() => this.setState({ confirming: false })}>Cancel</button>
                <button
                  className="btn btn-danger"
                  onClick={() => {
                    localStorage.removeItem(STORAGE_KEY);
                    location.assign('/');
                  }}
                >
                  Erase &amp; restart
                </button>
              </div>
            </div>
          ) : (
            <button className="btn btn-danger w-full" onClick={() => this.setState({ confirming: true })}>
              Erase saved data and restart
            </button>
          )}
        </div>
      </div>
    );
  }
}
