import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Edit3, Ban, FileDown } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../services/api';

export default function AdminMemberDetailPage() {
  const { id } = useParams();
  const [profile, setProfile] = useState(null);
  const [msg, setMsg] = useState('');

  const load = () => {
    api.get(`/admin/members/${id}`).then((res) => setProfile(res.data.data));
  };

  useEffect(() => {
    load();
  }, [id]);

  const approve = async () => {
    await api.put(`/admin/profiles/${id}/approve`, { verifyId: true, verifyChurch: true });
    setMsg('Profile approved and Pastor Verified!');
    load();
  };

  const reject = async () => {
    const reason = window.prompt('Enter rejection reason:');
    if (!reason) return;
    await api.put(`/admin/profiles/${id}/reject`, { reason });
    setMsg('Profile rejected.');
    load();
  };

  const requestCorrection = async () => {
    const notes = window.prompt('Enter correction instructions:');
    if (!notes) return;
    await api.put(`/admin/profiles/${id}/request-correction`, { notes });
    setMsg('Correction request sent.');
    load();
  };

  const toggleSuspend = async () => {
    const suspend = !profile.user.isSuspended;
    await api.put(`/admin/profiles/${id}/suspend`, { suspend });
    setMsg(suspend ? 'Account suspended.' : 'Account reactivated.');
    load();
  };

  const verifyPayment = async (paymentId) => {
    await api.put(`/admin/payments/${paymentId}/verify-manual`, { approve: true });
    setMsg('Payment verified!');
    load();
  };

  const downloadDoc = async (docId, fileName) => {
    const res = await api.get(`/admin/documents/${docId}/download`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
  };

  if (!profile) {
    return (
      <AdminLayout>
        <div className="card-elegant p-8 animate-pulse h-64" />
      </AdminLayout>
    );
  }

  const pendingPayment = profile.user?.paymentTransactions?.find(
    (p) => p.status === 'MANUAL_VERIFICATION_PENDING'
  );

  return (
    <AdminLayout>
      <div className="max-w-5xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-violetPrimary dark:text-goldAccent">{profile.matrimonyId}</span>
            <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">{profile.fullName}</h1>
            <p className="text-[14px] text-textLightSecondary dark:text-textDarkSecondary">
              Status: <strong>{profile.profileStatus}</strong> &bull; {profile.user.email} &bull; {profile.user.phone}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={approve} className="btn-primary py-2.5 px-4 text-[14px]">
              <CheckCircle2 className="w-4 h-4" /> Approve Profile
            </button>
            <button onClick={requestCorrection} className="btn-outline py-2.5 px-4 text-[14px]">
              <Edit3 className="w-4 h-4" /> Request Corrections
            </button>
            <button onClick={reject} className="btn-outline py-2.5 px-4 text-[14px] text-rose-600 dark:text-rose-300">
              <XCircle className="w-4 h-4" /> Reject
            </button>
            <button onClick={toggleSuspend} className="btn-outline py-2.5 px-4 text-[14px] text-amber-700 dark:text-amber-300">
              <Ban className="w-4 h-4" /> {profile.user.isSuspended ? 'Unsuspend' : 'Suspend'}
            </button>
            {pendingPayment && (
              <button onClick={() => verifyPayment(pendingPayment.id)} className="btn-gold py-2.5 px-4 text-[14px]">
                Verify Payment
              </button>
            )}
          </div>
        </div>

        {msg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-[14px] font-medium">
            {msg}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6 text-[15px]">
          <div className="card-elegant p-6 space-y-2">
            <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white border-b border-lavenderSoft dark:border-white/10 pb-2">
              Personal &amp; Family
            </h2>
            <p><strong>Age / Height:</strong> {profile.age} yrs &bull; {profile.heightCm} cm</p>
            <p><strong>Location:</strong> {profile.district}, {profile.state}</p>
            <p><strong>Education / Profession:</strong> {profile.educationDetails?.highestEducation} &bull; {profile.careerDetails?.profession}</p>
            <p><strong>Father / Mother:</strong> {profile.familyDetails?.fatherName} / {profile.familyDetails?.motherName}</p>
          </div>

          <div className="card-elegant p-6 space-y-2">
            <h2 className="font-heading text-[20px] font-bold text-violetDeep dark:text-white border-b border-lavenderSoft dark:border-white/10 pb-2">
              Christian &amp; Verification
            </h2>
            <p><strong>Denomination:</strong> {profile.spiritualDetails?.denominationName}</p>
            <p><strong>Church:</strong> {profile.spiritualDetails?.churchName}</p>
            <p><strong>Baptized:</strong> {profile.spiritualDetails?.isBaptized ? 'Yes' : 'No'}</p>
            {profile.documents?.length > 0 && (
              <div className="pt-2 space-y-2">
                {profile.documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between p-2.5 rounded-xl bg-lavenderSoft/50 dark:bg-white/5 text-[14px]">
                    <span>{doc.documentType}: {doc.fileName}</span>
                    <button onClick={() => downloadDoc(doc.id, doc.fileName)} className="btn-outline py-1 px-3 text-xs">
                      <FileDown className="w-3.5 h-3.5" /> View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
