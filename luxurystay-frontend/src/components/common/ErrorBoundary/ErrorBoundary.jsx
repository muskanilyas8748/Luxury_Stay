import { Component } from "react";

import styles from "./ErrorBoundary.module.css";

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("Something went wrong on this page:", error, info?.componentStack);
  }

  retry = () => this.setState({ failed: false });

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className={styles.wrap} role="alert">
        <div className={styles.card}>
          <span className={styles.mark} aria-hidden="true">!</span>
          <h1>Something went wrong</h1>
          <p>
            This page ran into a problem. Your data is safe. Please try again, or return to the home page.
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={this.retry}>
              Try again
            </button>
            <a className={styles.ghost} href="/">
              Go home
            </a>
          </div>
        </div>
      </main>
    );
  }
}
