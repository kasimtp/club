// Admin Members Directory & Manual Record Management Page
import React, { useState, useEffect } from 'react';
import {
  FiSearch, FiPlus, FiRefreshCw, FiLink, FiEye,
  FiAward, FiUser, FiCheckCircle, FiEdit2, FiLock
} from 'react-icons/fi';
import { useClubData } from '../../context/ClubDataContext';
import { authService } from '../../services/authService';
import Avatar from '../../components/ui/Avatar';
import Chip from '../../components/ui/Chip';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import CopyButton from '../../components/ui/CopyButton';
import DigitalIdCard from '../../components/ui/DigitalIdCard';
import { uploadMedia } from '../../services/uploadService';
import {
  buildFullName,
  splitFullName,
  extractNameInitials,
  extractPhoneLast3,
  MEMBERSHIP_TYPES,
  calculateMembershipExpiry,
  getMembershipState,
  normalizeMembershipId,
  toDateInputValue,
} from '../../utils/membershipId';
import { useAuth } from '../../context/AuthContext';

export default function AdminMembers() {
  const {
    members, renewMemberRecord, addManualMember, editMember,
    linkMember, unlinkMember
  } = useClubData();
  const { user: adminUser, isAdmin } = useAuth();

  const [idEditable, setIdEditable] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('All');
  const [selectedMember, setSelectedMember] = useState(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [memberToLink, setMemberToLink] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');

  // Manual record form
  const [addForm, setAddForm] = useState({
    membershipNumber: '',
    firstName: '',
    middleName: '',
    lastName: '',
    email: '',
    phone: '',
    membershipType: '1 Year Membership',
    dateOfBirth: '',
    gender: 'Male',
    bloodGroup: 'O+',
    joiningDate: new Date().toISOString().split('T')[0],
    address: '',
    photoURL: ''
  });
  const [savingMember, setSavingMember] = useState(false);

  const [editForm, setEditForm] = useState({
    membershipId: '',
    joiningDate: '',
    firstName: '',
    middleName: '',
    lastName: '',
    email: '',
    phone: '',
    membershipType: '1 Year Membership',
    dateOfBirth: '',
    gender: 'Male',
    bloodGroup: 'O+',
    address: '',
    photoURL: ''
  });

  useEffect(() => {
    authService.getAllUsers().then(setAllUsers);
  }, []);

  const filterTabs = ['All', 'Active', 'Expired', 'Old records', 'New members'];

  const filteredMembers = members.filter((m) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = !q ||
      m.name?.toLowerCase().includes(q) ||
      m.fullName?.toLowerCase().includes(q) ||
      m.email?.toLowerCase().includes(q) ||
      m.phone?.includes(q) ||
      m.membershipId?.toLowerCase().includes(q);

    const isExpired = m.expiryDate && new Date(m.expiryDate) < new Date();

    let matchesTab = true;
    if (filterTab === 'Active') matchesTab = !isExpired && m.status === 'approved';
    if (filterTab === 'Expired') matchesTab = isExpired;
    if (filterTab === 'Old records') matchesTab = m.source === 'old_record';
    if (filterTab === 'New members') matchesTab = m.source !== 'old_record';

    return matchesSearch && matchesTab;
  });

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const url = await uploadMedia(file, 'members', 'image');
        if (url) setAddForm(prev => ({ ...prev, photoURL: url }));
      } catch (err) {
        alert(err.message || 'Failed to process photo.');
      } finally {
        e.target.value = '';
      }
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (savingMember) return;
    if (!addForm.firstName.trim() || !addForm.lastName.trim() || !addForm.phone.trim()) {
      alert('First Name, Last Name, and Phone Number are required.');
      return;
    }

    const fullName = buildFullName(addForm);
    if (!addForm.membershipNumber.trim()) {
      try {
        extractNameInitials(fullName);
        extractPhoneLast3(addForm.phone);
      } catch (err) {
        alert(err.message);
        return;
      }
    }

    setSavingMember(true);
    try {
      await addManualMember({ ...addForm, fullName, name: fullName }, 'Admin');
      setIsAddOpen(false);
      setAddForm({
        membershipNumber: '',
        firstName: '',
        middleName: '',
        lastName: '',
        email: '',
        phone: '',
        membershipType: '1 Year Membership',
        dateOfBirth: '',
        gender: 'Male',
        bloodGroup: 'O+',
        joiningDate: new Date().toISOString().split('T')[0],
        address: '',
        photoURL: ''
      });
    } finally {
      setSavingMember(false);
    }
  };

  const openEditModal = (member) => {
    const parsed = splitFullName(member.fullName || member.name || '');
    setIdEditable(false);
    setEditForm({
      membershipId: member.membershipId || member.membershipNumber || '',
      joiningDate: toDateInputValue(member.joiningDate),
      firstName: member.firstName || parsed.firstName || '',
      middleName: member.middleName ?? parsed.middleName ?? '',
      lastName: member.lastName || parsed.lastName || '',
      email: member.email || '',
      phone: member.phone || member.mobile || '',
      membershipType: member.membershipType || '1 Year Membership',
      dateOfBirth: member.dateOfBirth || '',
      gender: member.gender || 'Male',
      bloodGroup: member.bloodGroup || 'O+',
      address: member.address || '',
      photoURL: member.photoURL || member.profilePhoto || '',
    });
    setEditingMember(member);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (savingEdit || !editingMember) return;
    if (!editForm.firstName.trim() || !editForm.lastName.trim() || !editForm.phone.trim()) {
      alert('First Name, Last Name, and Phone Number are required.');
      return;
    }

    const oldId = editingMember.membershipId || editingMember.membershipNumber || '';
    let newId = oldId;
    if (idEditable && editForm.membershipId.trim() && editForm.membershipId.trim().toUpperCase() !== oldId.toUpperCase()) {
      try {
        newId = normalizeMembershipId(editForm.membershipId);
      } catch (err) {
        alert(err.message);
        return;
      }
      if (oldId && !window.confirm(
        `Change Membership ID from ${oldId} to ${newId}?\n\nThis updates the member profile, digital ID card, directory and linked account. The old ID will stop working.`
      )) {
        return;
      }
    }

    setSavingEdit(true);
    try {
      const fullName = buildFullName(editForm);
      const payload = { ...editForm, fullName, name: fullName, membershipId: newId };
      await editMember(editingMember.id, payload, adminUser?.name || 'Admin');
      setEditingMember(null);
    } catch {
      // error toast is shown by the data context; keep the modal open so nothing is lost
    } finally {
      setSavingEdit(false);
    }
  };

  const openLinkModal = (member) => {
    setMemberToLink(member);
    setIsLinkOpen(true);
  };

  const handleLinkUser = async (targetUser) => {
    if (!memberToLink) return;
    await linkMember(memberToLink.id, targetUser);
    setIsLinkOpen(false);
    setMemberToLink(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">Official Members Roster</h1>
          <p className="text-xs text-ink-subtle">Directory of verified club members, renewals, and offline record transcription</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-72">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-subtle text-sm" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, name, email..."
              className="form-input pl-10 text-xs"
            />
          </div>

          <Button
            variant="primary"
            size="sm"
            icon={FiPlus}
            onClick={() => setIsAddOpen(true)}
          >
            Add Old Record
          </Button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
        {filterTabs.map((tab) => (
          <Chip
            key={tab}
            label={tab}
            variant="slate"
            active={filterTab === tab}
            onClick={() => setFilterTab(tab)}
          />
        ))}
      </div>

      {/* Members Table */}
      <div className="p-6 rounded-[30px] glass space-y-4">
        {filteredMembers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-ink">
              <thead>
                <tr className="border-b border-black/5 text-ink-subtle font-bold uppercase tracking-wider text-[10px]">
                  <th className="pb-3">Member & ID</th>
                  <th className="pb-3">Contact</th>
                  <th className="pb-3">Term Validity</th>
                  <th className="pb-3">Source</th>
                  <th className="pb-3">Linked User</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {filteredMembers.map((m) => {
                  const isExpired = m.expiryDate && new Date(m.expiryDate) < new Date();
                  const isLinked = Boolean(m.userId);

                  return (
                    <tr key={m.id} className="hover:bg-white/50 transition-colors">
                      <td className="py-3.5 pr-3 flex items-center gap-3">
                        <Avatar src={m.photoURL || m.profilePhoto} name={m.name || m.fullName} size="md" />
                        <div>
                          <span className="font-bold text-ink block">{m.fullName || m.name}</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono font-bold text-ember text-[10px]">
                              {m.membershipId || 'No ID'}
                            </span>
                            {m.membershipId && <CopyButton value={m.membershipId} />}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-medium text-ink">{m.email}</p>
                        <p className="text-ink-subtle font-mono">{m.phone || m.mobile}</p>
                      </td>
                      <td className="py-3.5 pr-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          isExpired ? 'bg-red-100 text-red-800' : getMembershipState(m) === 'upcoming' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {isExpired ? 'Expired' : getMembershipState(m) === 'upcoming' ? 'Starts Soon' : 'Active Pass'}
                        </span>
                        <p className="text-[10px] text-ink-subtle mt-0.5">
                          Exp: {m.expiryDate ? new Date(m.expiryDate).toLocaleDateString() : '1 Year'}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3">
                        <span className="text-[10px] text-ink-muted font-bold uppercase">
                          {m.source === 'old_record' ? 'Paper Archive' : 'Online Form'}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3">
                        {isLinked ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-[11px]">
                            <FiCheckCircle /> Linked
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openLinkModal(m)}
                            className="text-ember hover:underline font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <FiLink /> Link Account
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedMember(m)}
                            className="p-1.5 rounded-lg bg-white/70 hover:bg-white text-ink transition-colors"
                            title="View Digital Pass"
                          >
                            <FiEye />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(m)}
                            className="p-1.5 rounded-lg bg-white/70 hover:bg-white text-ink transition-colors"
                            title="Edit Member Details"
                          >
                            <FiEdit2 />
                          </button>

                          <button
                            type="button"
                            onClick={() => renewMemberRecord(m.id, 'Admin')}
                            className="px-2.5 py-1 rounded-full bg-ember hover:bg-[#E0582B] text-white font-bold text-[10px] transition-all flex items-center gap-1"
                            title="Extend 1 Year"
                          >
                            <FiRefreshCw /> +1 Yr
                          </button>

                          {isLinked && (
                            <button
                              type="button"
                              onClick={() => unlinkMember(m.id)}
                              className="px-2 py-1 rounded-lg bg-white/70 hover:bg-red-50 text-ink-muted hover:text-red-600 text-[10px] font-bold transition-all"
                            >
                              Unlink
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-ink-subtle space-y-2">
            <FiAward className="text-4xl mx-auto text-ink-subtle" />
            <p className="text-xs">No members found.</p>
          </div>
        )}
      </div>

      {/* View Digital Pass Modal */}
      <Modal
        isOpen={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title="Digital Membership Pass View"
        maxWidth="max-w-md"
      >
        {selectedMember && (
          <div className="space-y-4">
            <DigitalIdCard member={selectedMember} />
            <div className="flex justify-end pt-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedMember(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Old / Paper Member Record Modal */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Transcribe Offline Member Record"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4 text-left">
          
          <div className="flex items-center gap-4 p-3 rounded-2xl bg-white/60 border border-white">
            <div className="w-16 h-16 rounded-xl bg-white overflow-hidden flex items-center justify-center shrink-0">
              {addForm.photoURL ? (
                <img src={addForm.photoURL} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <FiUser className="text-2xl text-ink-subtle" />
              )}
            </div>
            <div className="flex-1">
              <label className="form-label mb-1">Member Photo (Optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="text-xs text-ink-muted"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="form-label">First Name *</label>
              <input
                type="text"
                value={addForm.firstName}
                onChange={(e) => setAddForm(prev => ({ ...prev, firstName: e.target.value }))}
                placeholder="e.g. Rafi"
                className="form-input text-xs"
                required
              />
            </div>
            <div>
              <label className="form-label">Middle Name</label>
              <input
                type="text"
                value={addForm.middleName}
                onChange={(e) => setAddForm(prev => ({ ...prev, middleName: e.target.value }))}
                placeholder="Optional"
                className="form-input text-xs"
              />
            </div>
            <div>
              <label className="form-label">Last Name *</label>
              <input
                type="text"
                value={addForm.lastName}
                onChange={(e) => setAddForm(prev => ({ ...prev, lastName: e.target.value }))}
                placeholder="e.g. Aliyar"
                className="form-input text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Membership ID (Optional)</label>
              <input
                type="text"
                value={addForm.membershipNumber}
                onChange={(e) => setAddForm(prev => ({ ...prev, membershipNumber: e.target.value }))}
                placeholder="Blank = auto UASC ID"
                className="form-input text-xs"
              />
            </div>
            <div>
              <label className="form-label">Membership Type</label>
              <select
                value={addForm.membershipType}
                onChange={(e) => setAddForm(prev => ({ ...prev, membershipType: e.target.value }))}
                className="form-input text-xs"
              >
                {MEMBERSHIP_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Email Address</label>
              <input
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm(prev => ({ ...prev, email: e.target.value }))}
                className="form-input text-xs"
              />
            </div>
            <div>
              <label className="form-label">Phone Number *</label>
              <input
                type="tel"
                value={addForm.phone}
                onChange={(e) => setAddForm(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="e.g. 987654301"
                className="form-input text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Date of Joining</label>
              <input
                type="date"
                value={addForm.joiningDate}
                onChange={(e) => setAddForm(prev => ({ ...prev, joiningDate: e.target.value }))}
                className="form-input text-xs"
              />
            </div>
            <div>
              <label className="form-label">Gender</label>
              <select
                value={addForm.gender}
                onChange={(e) => setAddForm(prev => ({ ...prev, gender: e.target.value }))}
                className="form-input text-xs"
              >
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={savingMember}>
              Save Member Record
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Member Details Modal (Membership ID editable by admins) */}
      <Modal
        isOpen={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title="Edit Member Details"
        maxWidth="max-w-lg"
      >
        {editingMember && (
          <form onSubmit={handleEditSubmit} className="space-y-4 text-left">
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1">
                  <FiLock className="text-xs" /> Membership ID
                </span>
                <div className="flex items-center gap-1.5">
                  {editingMember.membershipId && <CopyButton value={editingMember.membershipId} />}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        if (idEditable) setEditForm((prev) => ({ ...prev, membershipId: editingMember.membershipId || editingMember.membershipNumber || '' }));
                        setIdEditable((v) => !v);
                      }}
                      className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-ink transition-colors"
                      title={idEditable ? 'Cancel ID change' : 'Edit Membership ID'}
                    >
                      <FiEdit2 className="text-xs" />
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={editForm.membershipId}
                onChange={(e) => setEditForm((prev) => ({ ...prev, membershipId: e.target.value.toUpperCase() }))}
                readOnly={!idEditable}
                placeholder="Not assigned"
                className={`form-input text-xs font-mono font-bold ${idEditable ? '' : 'bg-transparent border-transparent px-0'}`}
              />
              <p className="text-[10px] text-amber-800/80">
                {idEditable
                  ? 'Must be unique. You will be asked to confirm before it changes.'
                  : 'Not regenerated when changing name or phone number.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="form-label">First Name *</label>
                <input
                  type="text"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm(prev => ({ ...prev, firstName: e.target.value }))}
                  className="form-input text-xs"
                  required
                />
              </div>
              <div>
                <label className="form-label">Middle Name</label>
                <input
                  type="text"
                  value={editForm.middleName}
                  onChange={(e) => setEditForm(prev => ({ ...prev, middleName: e.target.value }))}
                  className="form-input text-xs"
                />
              </div>
              <div>
                <label className="form-label">Last Name *</label>
                <input
                  type="text"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm(prev => ({ ...prev, lastName: e.target.value }))}
                  className="form-input text-xs"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="form-label">Phone Number *</label>
                <input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
                  className="form-input text-xs"
                  required
                />
              </div>
              <div>
                <label className="form-label">Membership Type</label>
                <select
                  value={editForm.membershipType}
                  onChange={(e) => setEditForm(prev => ({ ...prev, membershipType: e.target.value }))}
                  className="form-input text-xs"
                >
                  {MEMBERSHIP_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm(prev => ({ ...prev, email: e.target.value }))}
                  className="form-input text-xs"
                />
              </div>
              <div>
                <label className="form-label">Gender</label>
                <select
                  value={editForm.gender}
                  onChange={(e) => setEditForm(prev => ({ ...prev, gender: e.target.value }))}
                  className="form-input text-xs"
                >
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="form-label">Membership Start Date</label>
                <input
                  type="date"
                  value={editForm.joiningDate}
                  onChange={(e) => setEditForm(prev => ({ ...prev, joiningDate: e.target.value }))}
                  className="form-input text-xs"
                />
              </div>
              <div>
                <label className="form-label">Expiry Date (auto)</label>
                {(() => {
                  const changed =
                    editForm.joiningDate !== toDateInputValue(editingMember.joiningDate) ||
                    editForm.membershipType !== (editingMember.membershipType || '1 Year Membership');
                  const expiry = changed && editForm.joiningDate
                    ? calculateMembershipExpiry(editForm.joiningDate, editForm.membershipType)
                    : editingMember.expiryDate;
                  const state = getMembershipState({ joiningDate: editForm.joiningDate, expiryDate: expiry });
                  return (
                    <>
                      <input
                        type="text"
                        readOnly
                        value={expiry ? toDateInputValue(expiry) : 'Not set'}
                        className="form-input text-xs bg-white/50"
                      />
                      <p className="text-[10px] mt-1 font-semibold uppercase text-ink-subtle">
                        Status:{' '}
                        <span className={state === 'expired' ? 'text-red-600' : state === 'upcoming' ? 'text-amber-600' : 'text-emerald-600'}>
                          {state === 'upcoming' ? 'Upcoming' : state === 'expired' ? 'Expired' : 'Active'}
                        </span>
                      </p>
                    </>
                  );
                })()}
              </div>
            </div>

            <div>
              <label className="form-label">Address</label>
              <textarea
                value={editForm.address}
                onChange={(e) => setEditForm(prev => ({ ...prev, address: e.target.value }))}
                rows={2}
                className="form-textarea text-xs"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="outline" size="sm" type="button" onClick={() => setEditingMember(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" loading={savingEdit}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Link Account Modal */}
      <Modal
        isOpen={isLinkOpen}
        onClose={() => setIsLinkOpen(false)}
        title={`Link Google Account to ${memberToLink?.name || 'Member'}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search registered Google user by email/name..."
            className="form-input text-xs"
          />

          <div className="max-h-60 overflow-y-auto space-y-2 custom-scrollbar">
            {allUsers
              .filter(u => !userSearch || u.email?.toLowerCase().includes(userSearch.toLowerCase()) || u.name?.toLowerCase().includes(userSearch.toLowerCase()))
              .map((u) => (
                <div
                  key={u.uid}
                  onClick={() => handleLinkUser(u)}
                  className="p-3 rounded-xl bg-white/60 hover:bg-ember-soft border border-white hover:border-ember flex items-center justify-between cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3">
                    <Avatar src={u.profilePhoto} name={u.name} size="sm" />
                    <div>
                      <span className="font-bold text-ink block text-xs">{u.name}</span>
                      <span className="text-[10px] text-ink-subtle">{u.email}</span>
                    </div>
                  </div>
                  <span className="text-ember font-bold text-xs">Select →</span>
                </div>
              ))}
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsLinkOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
}
