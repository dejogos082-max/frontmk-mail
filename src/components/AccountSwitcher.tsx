import { useState } from 'react';
import type { User } from '../types';

export interface SavedMailAccount {
  email: string;
  displayName: string;
  slot: string;
}

interface AccountSwitcherProps {
  user: User;
  accounts: SavedMailAccount[];
  activeSlot: string | null;
  onSwitch: (account: SavedMailAccount) => void;
  onAdd: () => void;
}

export default function AccountSwitcher({ user, accounts, activeSlot, onSwitch, onAdd }: AccountSwitcherProps) {
  const [open, setOpen] = useState(false);
  const available = accounts.filter((account) => account.slot !== activeSlot || account.email !== user.email);
  return (
    <div className="account-switcher">
      <button type="button" className="account account-switcher-trigger" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="avatar mini" aria-hidden="true">{user.display_name[0]?.toUpperCase() || 'U'}</span>
        <span className="account-info">
          <strong>{user.display_name}</strong>
          <small title={user.email}>{user.email}</small>
        </span>
        <span className="account-switch-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && (
        <>
          <button type="button" className="account-menu-dismiss" aria-label="Fechar menu de contas" onClick={() => setOpen(false)} />
          <div className="account-switcher-menu" role="menu" aria-label="Contas FrontMK Mail">
            <div className="account-menu-heading">Contas salvas</div>
            {available.map((account) => (
              <button key={account.slot} type="button" role="menuitem" className="account-menu-item" onClick={() => { setOpen(false); onSwitch(account); }}>
                <span className="avatar mini" aria-hidden="true">{account.displayName[0]?.toUpperCase() || 'U'}</span>
                <span className="account-info"><strong>{account.displayName}</strong><small>{account.email}</small></span>
              </button>
            ))}
            <button type="button" role="menuitem" className="account-menu-add" onClick={() => { setOpen(false); onAdd(); }}>
              + Adicionar outra conta
            </button>
          </div>
        </>
      )}
    </div>
  );
}
