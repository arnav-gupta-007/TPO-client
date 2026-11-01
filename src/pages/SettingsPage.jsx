import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { api } from '../services/api.js';
import Toast from '../components/Toast.jsx';

const message=error=>error?.response?.data?.error?.message||'Could not save these settings.';

export default function SettingsPage({onProfileUpdated}){
  const [profile,setProfile]=useState(()=>JSON.parse(localStorage.getItem('placement_user')||'{}'));
  const [name,setName]=useState(profile.name||'');
  const [currentPassword,setCurrentPassword]=useState('');
  const [newPassword,setNewPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [loading,setLoading]=useState(true),[savingProfile,setSavingProfile]=useState(false),[savingPassword,setSavingPassword]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  useEffect(()=>{let alive=true;api.get('/settings').then(({data})=>{if(!alive)return;const account=data.data;setProfile(account);setName(account.full_name||'');}).catch(err=>{if(alive)setError(message(err));}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[]);
  async function saveProfile(event){event.preventDefault();setSavingProfile(true);setError('');setNotice('');try{const {data}=await api.patch('/settings/profile',{full_name:name});const next={...profile,...data.data,name:data.data.full_name};setProfile(next);localStorage.setItem('placement_user',JSON.stringify(next));onProfileUpdated?.(next);setNotice('Your profile has been updated.');}catch(err){setError(message(err));}finally{setSavingProfile(false);}}
  async function savePassword(event){event.preventDefault();setError('');setNotice('');if(newPassword!==confirmPassword){setError('New password and confirmation do not match.');return;}setSavingPassword(true);try{const {data}=await api.put('/settings/password',{current_password:currentPassword,new_password:newPassword});setCurrentPassword('');setNewPassword('');setConfirmPassword('');setNotice(data.data.message||'Password updated successfully.');}catch(err){setError(message(err));}finally{setSavingPassword(false);}}
  return <>
    <div className="page-heading"><div><div className="eyebrow">YOUR ACCOUNT</div><h1>Settings</h1><p>Manage your profile and sign-in security.</p></div></div>
    {error&&<div className="notice"><span>{error}</span></div>}<Toast message={notice} onClose={()=>setNotice('')}/>
    {loading?<div className="loading-box">Loading account settings…</div>:<div className="settings-grid">
      <section className="panel settings-panel"><div className="panel-heading"><div className="settings-heading-icon"><UserRound size={16}/></div><div><span className="eyebrow">PROFILE</span><h2>Personal details</h2></div></div><p className="settings-description">Update the name shown in your placement portal account.</p><form onSubmit={saveProfile} className="settings-form"><label>Full name *<input required minLength="2" maxLength="160" autoComplete="name" value={name} onChange={event=>setName(event.target.value)}/></label><label>Email address<input type="email" value={profile.email||''} readOnly/><small>Email is managed by your sign-in account.</small></label><div className="settings-account-meta"><span>Role</span><strong>{profile.role||'Staff'}</strong></div><button className="button primary-button" disabled={savingProfile||name.trim()===(profile.full_name||profile.name||'')}>{savingProfile?'Saving…':'Save profile'}</button></form></section>
      <section className="panel settings-panel"><div className="panel-heading"><div className="settings-heading-icon"><KeyRound size={16}/></div><div><span className="eyebrow">SECURITY</span><h2>Change password</h2></div></div><p className="settings-description">Confirm your current password before choosing a new one. Use at least 8 characters.</p>{!profile.email?<div className="form-error">A password change requires an email sign-in account.</div>:<form onSubmit={savePassword} className="settings-form"><label>Current password *<input required type="password" autoComplete="current-password" value={currentPassword} onChange={event=>setCurrentPassword(event.target.value)}/></label><label>New password *<input required minLength="8" maxLength="256" type="password" autoComplete="new-password" value={newPassword} onChange={event=>setNewPassword(event.target.value)}/></label><label>Confirm new password *<input required minLength="8" maxLength="256" type="password" autoComplete="new-password" value={confirmPassword} onChange={event=>setConfirmPassword(event.target.value)}/></label><button className="button primary-button" disabled={savingPassword}>{savingPassword?'Updating…':'Update password'}</button></form>}</section>
      <section className="panel settings-access-note"><ShieldCheck size={17}/><div><strong>Account access</strong><span>Your role and section permissions are managed by an administrator in Team &amp; permissions.</span></div></section>
    </div>}
  </>;
}
