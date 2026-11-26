import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { DoctorResponse, Doctor } from '../../types';

export function mapDoctorResponseToDoctor(doc: DoctorResponse): Doctor {
  const avatarIndex = (doc.id.charCodeAt(0) + doc.id.charCodeAt(1)) % 3;
  const avatars = [
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDwIHfji95NrJ0Ii-tVXUwfvlx-oWCxvdOJEbB0hffCqyXYlGp6T5gbn3LQNneKPPBGj8Q29qmgzM7ThJ8gWJ-oV83nc5MWfVgXK-rFibnCqP-GZNDpLjES3KpgpiCzbWTboeRLfy05lnO1iUsvIlXR0R6oytGccbx2cuDqKBoCh-sL7jZTshLAtRMGcyWuy9pWrT1-sZfGN97PFUKgVoLIquFz2PFxkLExtID1k0Ofb-cpz3KxLJ_b',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCi7HYnBvxNSApG7XZyW7kh2u71Zh4lqnGQmZsyBRuqop7aZy_kn8it3UdqfFyUrPJlcRyv-cSP9ZKGmdNkXh-9z9HNvuw-pcxOz75YXKFbuSrgFGGbt2ocNa5GiS6HsJJMdV57VO2zxs5LYkoL3k9DXDGRzsdufsPr1iU0VwE1oKSFZEl3Ho3VIUXyKpFX2ehSluCQ_e2b8LFLLXb_eElbUrrI6lZMLdM4T1-I55EENbImEbhODCxe',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuApMYtRWgYNsdPNk_DOXxmBX7Av-gAjO__H0ivoz8liyRNidcg0cutlLejKWr9I2oQt2GbrZePljzyJfNlyBa7ja8Dk8w2aBgFspInwR6O482TZHLcEnlysAAssjscd2W_j-ViAahue6lI5EvEaotzDdF4DgZL3bzk8xa6jSli1KwPMG4Y6Gls4zipfMdl2lZ-fmIWq3-iE21cv8xEGVJZ-MC6bK5JFly_FBHRaOd7DqeOuHCOezuI4',
  ];

  return {
    id: doc.id,
    name: doc.full_name,
    title: `${doc.specialization} Specialist`,
    specialty: doc.specialization,
    qualifications: `MD • Lic: ${doc.license_number}`,
    experienceYears: 7,
    rating: 4.9,
    reviewsCount: 38,
    bio: `Licensed practitioner specializing in ${doc.specialization}. Consultations include comprehensive physical evaluation, diagnostic review, and tailored treatment planning.`,
    consultationFee: doc.consultation_fee || 75,
    avatar: avatars[avatarIndex],
    availableToday: true,
    nextAvailable: 'Today 10:30 AM',
    workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    workingHours: '09:00 AM - 05:00 PM',
    phone: '555-0199',
    email: 'doctor@carepoint.clinic',
    status: 'active',
  };
}

export const DoctorSearch: React.FC = () => {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [rawDoctors, setRawDoctors] = useState<DoctorResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');

  useEffect(() => {
    let isMounted = true;

    const fetchDoctors = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const data = await DoctorService.listDoctors();
        if (isMounted) {
          setRawDoctors(data);
          setDoctors(data.map(mapDoctorResponseToDoctor));
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || 'Failed to load doctors directory from backend.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchDoctors();

    return () => {
      isMounted = false;
    };
  }, []);

  const specialties = ['All', ...Array.from(new Set(doctors.map((d) => d.specialty)))];

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSearch =
      doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.specialty.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSpecialty = selectedSpecialty === 'All' || doc.specialty === selectedSpecialty;
    return matchesSearch && matchesSpecialty;
  });

  return (
    <div className="space-y-6 antialiased">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Find & Book a Doctor</h1>
        <p className="text-xs text-[#52667A] mt-1">
          Explore CarePoint specialists, check real-time availability, and reserve consultation slots.
        </p>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white p-4 rounded-xl border border-[#D9E3EE] shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
        {/* Search Bar */}
        <div className="relative w-full">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#718096]">
            search
          </span>
          <input
            type="text"
            placeholder="Search doctor by name, specialty, or condition..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-11 pl-10 pr-4 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A]"
          />
        </div>

        {/* Specialty Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {specialties.map((spec) => (
            <button
              key={spec}
              onClick={() => setSelectedSpecialty(spec)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                selectedSpecialty === spec
                  ? 'bg-[#0B2A4A] text-white shadow-xs'
                  : 'bg-[#EEF4FA] text-[#52667A] hover:bg-[#D9E3EE]'
              }`}
            >
              {spec}
            </button>
          ))}
        </div>
      </div>

      {/* Loading & Error States */}
      {isLoading && (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-12 text-center space-y-3 shadow-xs">
          <div className="w-8 h-8 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-bold text-[#52667A]">Loading doctors directory from database...</p>
        </div>
      )}

      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Doctor Cards Grid */}
      {!isLoading && !errorMessage && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.length === 0 ? (
            <div className="col-span-full bg-white border border-[#D9E3EE] rounded-xl p-12 text-center text-xs text-[#52667A]">
              No doctors found matching your criteria.
            </div>
          ) : (
            filteredDoctors.map((doc) => (
              <div
                key={doc.id}
                className="bg-white border border-[#D9E3EE] rounded-xl p-5 hover:border-[#0B2A4A] transition-all flex flex-col justify-between shadow-[0_2px_8px_rgba(11,42,74,0.06)]"
              >
                <div>
                  <div className="flex items-start gap-4 mb-4">
                    <img
                      src={doc.avatar}
                      alt={doc.name}
                      className="w-16 h-16 rounded-xl object-cover border border-[#D9E3EE] flex-shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-extrabold text-sm text-[#102A43]">{doc.name}</h3>
                        <span className="material-symbols-outlined text-[#0B2A4A] text-sm" title="Verified Provider">
                          verified
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#0B2A4A]">{doc.title}</p>
                      <p className="text-[11px] text-[#52667A] mt-0.5">{doc.qualifications}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="flex items-center gap-0.5 text-xs font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          <span className="material-symbols-outlined text-xs fill-1">star</span>
                          {doc.rating} ({doc.reviewsCount})
                        </span>
                        <span className="text-[11px] text-[#52667A]">{doc.experienceYears} yrs exp</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#52667A] line-clamp-2 mb-4 leading-relaxed">{doc.bio}</p>

                  <div className="space-y-1.5 pt-3 border-t border-[#D9E3EE] text-xs text-[#52667A]">
                    <div className="flex justify-between items-center">
                      <span>Consultation Fee:</span>
                      <span className="font-extrabold text-[#102A43]">${doc.consultationFee}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Availability:</span>
                      <span
                        className={`font-bold text-[11px] px-2.5 py-0.5 rounded-full ${
                          doc.availableToday
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-[#EEF4FA] text-[#52667A] border border-[#D9E3EE]'
                        }`}
                      >
                        {doc.nextAvailable}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 flex gap-2 border-t border-[#D9E3EE]">
                  <button
                    onClick={() => navigate(`/patient/doctors/${doc.id}`)}
                    className="flex-1 py-2 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-xs rounded-lg transition-colors text-center border border-[#D9E3EE] cursor-pointer"
                  >
                    View Profile
                  </button>
                  <button
                    onClick={() => navigate(`/patient/doctors/${doc.id}?book=true`)}
                    className="flex-1 py-2 bg-[#0B2A4A] hover:bg-[#123B63] text-white font-bold text-xs rounded-lg transition-colors shadow-xs text-center cursor-pointer"
                  >
                    Book Visit
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
