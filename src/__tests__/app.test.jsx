import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import { storage } from '../utils/storage';

describe('Application Render & Tab Navigation (Task 2 & Task 9)', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders the application header and project title without errors', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: /Indoor Navigation for the Visually Impaired/i,
      })
    ).toBeInTheDocument();
  });

  it('renders accessible navigation tabs for Dashboard, Indoor Map, and Settings', () => {
    render(<App />);

    expect(screen.getByRole('tab', { name: /Dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Indoor Map/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Accessibility Settings/i })).toBeInTheDocument();
  });

  it('displays navigation status panel with building and endpoints', () => {
    render(<App />);

    const statusRegion = screen.getByRole('region', { name: /Current Navigation Status/i });
    expect(statusRegion).toBeInTheDocument();
    expect(statusRegion).toHaveTextContent(/Building & Floor/i);
    expect(statusRegion).toHaveTextContent(/Start Location/i);
    expect(statusRegion).toHaveTextContent(/Destination/i);
  });

  it('switches to the Indoor Map tab when selected', () => {
    render(<App />);

    const mapTab = screen.getByRole('tab', { name: /Indoor Map/i });
    fireEvent.click(mapTab);

    expect(mapTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: /Interactive Indoor Floor Map/i })).toBeInTheDocument();
  });

  it('switches to Accessibility Settings tab and allows theme switching', () => {
    render(<App />);

    const settingsTab = screen.getByRole('tab', { name: /Accessibility Settings/i });
    fireEvent.click(settingsTab);

    expect(settingsTab).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('heading', { name: /Accessibility & Navigation Preferences/i })
    ).toBeInTheDocument();

    const highContrastBtn = screen.getByRole('button', { name: /High Contrast/i });
    fireEvent.click(highContrastBtn);

    expect(highContrastBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('allows swapping start and destination in location selector', () => {
    render(<App />);

    const swapButton = screen.getByRole('button', {
      name: /Swap starting location and destination/i,
    });
    expect(swapButton).toBeInTheDocument();

    fireEvent.click(swapButton);
    // After swapping, status banner with swapped confirmation appears
    expect(screen.getByText(/Start location and destination swapped/i)).toBeInTheDocument();
  });
});
