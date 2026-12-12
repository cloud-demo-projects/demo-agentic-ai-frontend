import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the health app', () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: /AI Health Strategist App/i })).toBeInTheDocument();
});
