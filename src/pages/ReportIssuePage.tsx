import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LocateFixed,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { CivicMap } from '../components/CivicMap';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import {
  COMPLAINT_PRIORITIES,
  ISSUE_CATEGORIES,
  type AiClassification,
  type ComplaintPriority,
  type ComplaintRecord,
  type IssueCategory,
} from '../types/civic';

import { KNOWN_CITY_WARDS } from '../utils/civicLogic';

const DEFAULT_AREAS = KNOWN_CITY_WARDS.bhopal;

const GPS_PLACEHOLDER_ADDRESS = 'Detected GPS location (update street landmark if needed)';

const STEPS = ['Issue Details', 'Location & Map', 'Media Upload', 'Review & Submit'];

interface ReverseGeocodeResponse {
  city: string;
  state: string;
  ward: string;
  displayAddress: string;
  suggestions: string[];
  source: 'nominatim' | 'unavailable';
}

export function ReportIssuePage() {
  const { navigate, pushToast, refreshNotifications } = useApp();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Road Damage / Potholes');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('Medium');
  const [location, setLocation] = useState('');
  const [area, setArea] = useState('MP Nagar');
  const [wardSuggestions, setWardSuggestions] = useState<string[]>(DEFAULT_AREAS);
  const [detectedCity, setDetectedCity] = useState('Bhopal');
  const [detectedState, setDetectedState] = useState('Madhya Pradesh');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 23.2332,
    lng: 77.4343,
  });
  const [images, setImages] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [video, setVideo] = useState<{ name: string; dataUrl: string } | null>(null);
  const [aiResult, setAiResult] = useState<AiClassification | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [reverseGeoLoading, setReverseGeoLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<ComplaintRecord | null>(null);
  const geocodeSeqRef = useRef(0);

  const handleAnalyzeWithAI = async () => {
    setError('');
    if (title.trim().length < 5 && description.trim().length < 10) {
      setError('Enter a brief title and description first so AI can classify your report.');
      return;
    }
    setAiLoading(true);
    try {
      const res = await apiRequest<{ classification: AiClassification }>('/ai/classify', {
        method: 'POST',
        body: JSON.stringify({ title, description, area }),
      });
      setAiResult(res.classification);
      setCategory(res.classification.suggestedCategory);
      setPriority(res.classification.suggestedPriority);
      pushToast(
        'success',
        res.classification.source === 'gemini'
          ? 'Gemini AI suggested category and urgency level.'
          : 'Rule-based triage suggested category and urgency level.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze report.');
    } finally {
      setAiLoading(false);
    }
  };

  const resolveLocationDetails = async (
    lat: number,
    lng: number,
    options: { updateAddress?: boolean } = {}
  ): Promise<boolean> => {
    const seq = ++geocodeSeqRef.current;
    setReverseGeoLoading(true);
    try {
      const params = new URLSearchParams({
        lat: lat.toFixed(5),
        lng: lng.toFixed(5),
      });
      const res = await apiRequest<ReverseGeocodeResponse>(`/geocode/reverse?${params.toString()}`);
      if (seq !== geocodeSeqRef.current) return false;

      if (res.source === 'nominatim') {
        setDetectedCity(res.city);
        setDetectedState(res.state);

        const nextSuggestions =
          res.suggestions.length > 0
            ? res.suggestions
            : res.ward
              ? [res.ward]
              : res.city
                ? [res.city]
                : [];
        setWardSuggestions(nextSuggestions);

        const nextWard = res.ward || nextSuggestions[0] || res.city;
        if (nextWard) {
          setArea(nextWard);
        }

        if (res.displayAddress) {
          setLocation((prev) => {
            const trimmed = prev.trim();
            if (options.updateAddress || !trimmed || trimmed === GPS_PLACEHOLDER_ADDRESS) {
              return res.displayAddress;
            }
            return prev;
          });
        }
        return true;
      }
      return false;
    } catch {
      // Keep manual ward entry available even if reverse geocoding is unreachable
      return false;
    } finally {
      if (seq === geocodeSeqRef.current) {
        setReverseGeoLoading(false);
      }
    }
  };

  const handlePickLocation = (nextCoords: { lat: number; lng: number }) => {
    setCoords(nextCoords);
    void resolveLocationDetails(nextCoords.lat, nextCoords.lng, { updateAddress: false });
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      pushToast('error', 'Geolocation is not supported in this browser.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextCoords = {
          lat: Math.round(pos.coords.latitude * 100000) / 100000,
          lng: Math.round(pos.coords.longitude * 100000) / 100000,
        };
        setCoords(nextCoords);
        if (!location.trim()) {
          setLocation(GPS_PLACEHOLDER_ADDRESS);
        }
        const resolved = await resolveLocationDetails(nextCoords.lat, nextCoords.lng, {
          updateAddress: true,
        });
        pushToast(
          'success',
          resolved
            ? 'Current coordinates and ward updated from GPS.'
            : 'Coordinates captured. Enter your ward / area manually if needed.'
        );
        setGeoLoading(false);
      },
      () => {
        pushToast('error', 'Location permission denied. Click on the map to pin manually.');
        setGeoLoading(false);
      },
      { timeout: 8000 }
    );
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setError('');
    if (images.length + files.length > 4) {
      setError('You can upload up to 4 images per report.');
      return;
    }
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setError('Only JPEG, PNG, and WebP images are supported.');
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        setError(`${file.name} exceeds the 3 MB image limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImages((prev) => [...prev, { name: file.name, dataUrl: reader.result as string }]);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      setError('Video must be MP4 or WebM format.');
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      setError('Video must be under 7 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setVideo({ name: file.name, dataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const validateStep = (targetStep: number): boolean => {
    setError('');
    if (targetStep === 0) {
      if (title.trim().length < 5) {
        setError('Issue title must be at least 5 characters.');
        return false;
      }
      if (description.trim().length < 15) {
        setError('Please enter a detailed description (at least 15 characters).');
        return false;
      }
    }
    if (targetStep === 1) {
      if (!location.trim()) {
        setError('Please enter the street address or landmark.');
        return false;
      }
      if (area.trim().length < 2) {
        setError('Please enter or select the ward / area for this location.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = async () => {
    if (!validateStep(0) || !validateStep(1)) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest<{ complaint: ComplaintRecord }>('/complaints', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          category,
          description: description.trim(),
          priority,
          location: location.trim(),
          area: area.trim(),
          latitude: coords.lat,
          longitude: coords.lng,
          images: images.map((i) => i.dataUrl),
          video: video?.dataUrl || null,
        }),
      });
      setSubmittedRecord(res.complaint);
      void refreshNotifications();
      pushToast('success', `Complaint ${res.complaint.complaintId} submitted successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRecord) {
    return (
      <PortalLayout title="Report Submitted" breadcrumb="Citizen Portal / Report Issue">
        <div className="max-w-2xl mx-auto p-8 rounded-2xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] text-center">
          <div className="w-12 h-12 rounded-full bg-[#e0e7ff] dark:bg-[#1f2440] text-[#21976B] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-extrabold text-[#0f172a] dark:text-[#f1f5f9]">
            Your civic issue has been logged
          </h2>
          <p className="mt-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
            Use your unique tracking ID below to monitor verification, assignment, and resolution.
          </p>
          <p className="mt-5 font-mono text-2xl font-bold text-[#4f46e5] dark:text-[#a5b4fc] tabular-nums">
            {submittedRecord.complaintId}
          </p>
          <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8]">
            {submittedRecord.category} · {submittedRecord.area} · {submittedRecord.priority} Priority
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/complaints/${submittedRecord.id}`)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg"
            >
              Track Complaint
            </button>
            <button
              type="button"
              onClick={() => navigate('/complaints')}
              className="px-5 py-2.5 text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e9f2] dark:border-[#2d354a] rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1f2538]"
            >
              Go to My Complaints
            </button>
          </div>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout title="Report a Civic Issue" breadcrumb="Citizen Portal / New Complaint">
      <div className="max-w-4xl mx-auto">
        {/* Stepper Header */}
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => {
                    if (idx < step || validateStep(step)) setStep(idx);
                  }}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${
                    active
                      ? 'bg-[#4f46e5] text-white border-[#4f46e5] dark:bg-[#6366f1] dark:text-[#ffffff] dark:border-[#818cf8]'
                      : done
                        ? 'bg-[#e0e7ff] dark:bg-[#1f2440] text-[#0f172a] dark:text-[#a5b4fc] border-[#c7d2fe] dark:border-[#4f46e5]'
                        : 'bg-white dark:bg-[#131722] text-[#64748b] dark:text-[#94a3b8] border-[#e5e9f2] dark:border-[#23293a]'
                  }`}
                >
                  <span className="font-mono text-[11px] opacity-80 tabular-nums">0{idx + 1}.</span>
                  <p className="text-xs font-bold mt-0.5 truncate">{label}</p>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="issue-title" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
                  Issue Title
                </label>
                <input
                  id="issue-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Large pothole causing traffic hazard near MG Road metro"
                  className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                />
              </div>

              <div>
                <label htmlFor="issue-desc" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
                  Detailed Description
                </label>
                <textarea
                  id="issue-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the severity, nearby landmark, and how long the issue has existed..."
                  className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#f1f5f9] dark:bg-[#10141f] border border-[#c7d2fe] dark:border-[#23293a]">
                <div className="text-xs text-[#475569] dark:text-[#94a3b8]">
                  <p className="font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                    Smart category & urgency suggestion
                  </p>
                  <p className="mt-0.5">
                    Optionally analyze your description to auto-select category and check for duplicates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleAnalyzeWithAI()}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4f46e5] hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Analyzing...' : 'Suggest with AI'}
                </button>
              </div>

              {aiResult && (
                <div className="p-4 rounded-xl bg-white dark:bg-[#0f131d] border border-[#e5e9f2] dark:border-[#2d354a] text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                      Suggested: {aiResult.suggestedCategory} · {aiResult.suggestedPriority} Priority
                    </span>
                    <span className="text-[#64748b] dark:text-[#94a3b8]">
                      Source: {aiResult.source === 'gemini' ? 'Gemini AI' : 'Rule-based fallback'}
                    </span>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8]">
                    Responsible unit: {aiResult.suggestedDepartment}
                  </p>
                  {aiResult.duplicateWarning && (
                    <p className="text-[#B45309] dark:text-[#FCD96B] font-medium">
                      Potential duplicate nearby: {aiResult.duplicateCandidateIds.join(', ')}
                    </p>
                  )}
                  {aiResult.spamLikelihood !== 'low' && (
                    <p className="text-[#B45309] dark:text-[#FCD96B]">
                      Review note: {aiResult.spamReason}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="issue-category" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
                    Issue Category
                  </label>
                  <select
                    id="issue-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IssueCategory)}
                    className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  >
                    {ISSUE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="issue-priority" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
                    Urgency / Priority
                  </label>
                  <select
                    id="issue-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                    className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  >
                    {COMPLAINT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="issue-location" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
                    Street Address / Landmark
                  </label>
                  <input
                    id="issue-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Station Road, Near Civil Hospital"
                    className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] dark:text-[#f1f5f9] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  />
                </div>
                <div>
                  <label htmlFor="issue-area" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
                    Ward / Area
                  </label>
                  <input
                    id="issue-area"
                    type="text"
                    list="civicsetu-ward-options"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Select or type ward / area"
                    className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] dark:text-[#f1f5f9] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  />
                  <datalist id="civicsetu-ward-options">
                    {wardSuggestions.map((a) => (
                      <option key={a} value={a} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs text-[#64748b] dark:text-[#94a3b8] font-mono tabular-nums">
                    Coordinates: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </div>
                  <div className="text-xs text-[#475569] dark:text-[#94a3b8]">
                    {reverseGeoLoading
                      ? 'Detecting city and ward for this location...'
                      : detectedCity
                        ? `Detected: ${detectedCity}${detectedState ? `, ${detectedState}` : ''} — pick a suggested ward or type your own.`
                        : 'Type your ward / area or click the map to auto-fill.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={geoLoading || reverseGeoLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e9f2] dark:border-[#2d354a] rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#162033] disabled:opacity-60 transition-colors"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {geoLoading ? 'Detecting...' : 'Use My Location'}
                </button>
              </div>

              <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                Click anywhere on the map or drag the pin to mark the exact spot and auto-update the ward.
              </p>

              <CivicMap
                pickerMode
                pickedCoords={coords}
                center={[coords.lat, coords.lng]}
                zoom={13}
                heightClass="h-[360px]"
                onPickLocation={handlePickLocation}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                  Upload photographs (optional, up to 4)
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                  JPEG, PNG, or WebP format. Maximum 3 MB per image.
                </p>
                <label className="mt-3 flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-[#e5e9f2] dark:border-[#2d354a] bg-[#f8f9fc] dark:bg-[#0f131d] hover:border-[#4f46e5] cursor-pointer transition-colors">
                  <UploadCloud className="w-7 h-7 text-[#4f46e5] dark:text-[#a5b4fc]" />
                  <span className="mt-2 text-sm font-medium text-[#0f172a] dark:text-[#f1f5f9]">
                    Click to select photos from your device
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>

                {images.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {images.map((img, i) => (
                      <div key={img.name + i} className="relative rounded-xl overflow-hidden border border-[#e5e9f2] dark:border-[#23293a] aspect-[4/3]">
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                          aria-label={`Remove ${img.name}`}
                          className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/65 text-white hover:bg-[#DC5353]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-5 border-t border-[#e5e9f2] dark:border-[#23293a]">
                <p className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                  Optional short video clip
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                  MP4 or WebM format, under 7 MB.
                </p>
                <label className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#e5e9f2] dark:border-[#2d354a] rounded-lg cursor-pointer hover:bg-[#f1f5f9] dark:hover:bg-[#1b2030]">
                  <UploadCloud className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                  <span>{video ? video.name : 'Choose Video File'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={handleVideoUpload}
                    className="sr-only"
                  />
                </label>
                {video && (
                  <button
                    type="button"
                    onClick={() => setVideo(null)}
                    className="ml-3 text-xs font-semibold text-[#DC5353] hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                Review your report before submitting
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-b border-[#e5e9f2] dark:border-[#23293a] py-5">
                <div>
                  <dt className="text-xs text-[#64748b] dark:text-[#94a3b8]">Title</dt>
                  <dd className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] mt-0.5">{title}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748b] dark:text-[#94a3b8]">Category & Priority</dt>
                  <dd className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] mt-0.5">
                    {category} · {priority}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748b] dark:text-[#94a3b8]">Location & Area</dt>
                  <dd className="text-[#0f172a] dark:text-[#e0e7ff] mt-0.5">
                    {location} ({area})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748b] dark:text-[#94a3b8]">Coordinates</dt>
                  <dd className="font-mono text-xs text-[#0f172a] dark:text-[#e0e7ff] mt-0.5 tabular-nums">
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#64748b] dark:text-[#94a3b8]">Description</dt>
                  <dd className="text-[#0f172a] dark:text-[#e0e7ff] mt-0.5 leading-relaxed">
                    {description}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#64748b] dark:text-[#94a3b8]">Attachments</dt>
                  <dd className="text-[#0f172a] dark:text-[#e0e7ff] mt-0.5">
                    {images.length} photo(s){video ? ', 1 video clip' : ''}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {error && (
            <p className="mt-5 text-xs font-medium text-[#DC5353]" role="alert">
              {error}
            </p>
          )}

          <div className="mt-8 pt-5 border-t border-[#e5e9f2] dark:border-[#23293a] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (step === 0 ? navigate('/dashboard') : setStep((s) => s - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#1b2030]"
            >
              <ArrowLeft className="w-4 h-4" />
              {step === 0 ? 'Cancel' : 'Back'}
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg transition-colors"
              >
                Next Step
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] disabled:opacity-60 rounded-lg transition-colors"
              >
                {submitting ? 'Submitting...' : 'Submit Complaint'}
              </button>
            )}
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
