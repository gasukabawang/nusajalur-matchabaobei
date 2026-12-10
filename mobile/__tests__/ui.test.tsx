import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Avatar, PillButton, ProgressBar } from '../src/components/ui';

describe('komponen UI', () => {
  it('PillButton menjalankan onPress saat ditekan', async () => {
    const onPress = jest.fn();
    await render(<PillButton label="Beli tiket" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Beli tiket'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('PillButton menampilkan loading dan tidak menampilkan label saat memproses', async () => {
    await render(<PillButton label="Beli tiket" onPress={() => {}} loading />);
    expect(screen.queryByText('Beli tiket')).toBeNull();
  });

  it('Avatar tanpa foto menampilkan inisial nama', async () => {
    await render(<Avatar name="Kang Ridwan Budaya" size={40} />);
    expect(screen.getByText('KR')).toBeTruthy();
  });

  it('Avatar dengan nama kosong menampilkan tanda tanya', async () => {
    await render(<Avatar name="  " size={40} />);
    expect(screen.getByText('?')).toBeTruthy();
  });

  it('ProgressBar dirender tanpa error untuk nilai di luar 0-100', async () => {
    await expect(render(<ProgressBar pct={140} />)).resolves.toBeTruthy();
  });
});
