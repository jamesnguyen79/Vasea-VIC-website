'use strict';

// Profile JSON shape + completeness scoring for individual (academia+industry) and corporate members.

function emptyProfile(type) {
  if (type === 'corporate') {
    return {
      avatar_url: '', tagline: '', about: '',
      org: { org_name: '', abn: '', website: '', industry: '', state: '' },
      products: [], looking_for: [], reps: []
    };
  }
  return {
    headline: '', avatar_url: '', bio: '',
    basic: { full_name: '', work_email: '', personal_email: '', phone: '', linkedin: '', orcid: '', state: '' },
    expertise: [], experience: [], education: [], positions: [], projects: [], publications: [], availability: []
  };
}

// Build an initial profile from an approved application so the member starts pre-filled.
function fromApplication(app) {
  if (app.type === 'corporate') {
    const p = emptyProfile('corporate');
    p.org.org_name = app.company_name || '';
    p.org.abn = app.abn || '';
    p.org.website = app.company_website || '';
    p.org.industry = app.industry || '';
    p.org.state = app.state || '';
    p.about = app.bio || '';
    if (app.occupation || app.work_email) {
      p.reps.push({ name: [app.first_name, app.last_name].filter(Boolean).join(' '), email: app.work_email || '', role: app.occupation || 'Primary contact' });
    }
    return p;
  }
  const p = emptyProfile('individual');
  p.headline = [app.occupation, app.organisation].filter(Boolean).join(' · ');
  p.bio = app.bio || '';
  p.basic.full_name = [app.title, app.first_name, app.last_name].filter(Boolean).join(' ');
  p.basic.work_email = app.work_email || '';
  p.basic.personal_email = app.personal_email || '';
  p.basic.phone = app.phone || '';
  p.basic.linkedin = app.linkedin || '';
  p.basic.state = app.state || '';
  if (app.industry) p.expertise.push(app.industry);
  if (app.occupation) p.experience.push({ role: app.occupation, org: app.organisation || '', start: '', end: 'Present', desc: '' });
  if (app.qualification) p.education.push({ qualification: app.qualification, institution: app.organisation || '', year: '' });
  return p;
}

function has(v) { return Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()); }

// Returns { pct, sections:[{key,label,done,weight}] }
function completeness(profile, type) {
  const p = profile || emptyProfile(type);
  let sections;
  if (type === 'corporate') {
    const o = p.org || {};
    sections = [
      { key: 'org', label: 'Organisation details', done: has(o.org_name) && has(o.abn), weight: 25 },
      { key: 'logo', label: 'Logo', done: has(p.avatar_url), weight: 10 },
      { key: 'about', label: 'About the organisation', done: has(p.about), weight: 15 },
      { key: 'products', label: 'Products & services', done: has(p.products), weight: 20 },
      { key: 'looking_for', label: "What you're looking for", done: has(p.looking_for), weight: 20 },
      { key: 'reps', label: 'Representatives', done: has(p.reps), weight: 10 }
    ];
  } else {
    const b = p.basic || {};
    sections = [
      { key: 'basic', label: 'Basic info', done: has(b.full_name) && has(b.work_email), weight: 15 },
      { key: 'photo', label: 'Profile photo', done: has(p.avatar_url), weight: 10 },
      { key: 'bio', label: 'About & bio', done: has(p.bio), weight: 10 },
      { key: 'expertise', label: 'Expertise areas', done: has(p.expertise), weight: 15 },
      { key: 'experience', label: 'Work experience', done: has(p.experience), weight: 15 },
      { key: 'education', label: 'Education', done: has(p.education), weight: 10 },
      { key: 'posproj', label: 'Positions & projects', done: has(p.positions) || has(p.projects), weight: 10 },
      { key: 'publications', label: 'Publications', done: has(p.publications), weight: 10 },
      { key: 'linkedin', label: 'LinkedIn URL', done: has(b.linkedin), weight: 5 }
    ];
  }
  const pct = sections.reduce((s, x) => s + (x.done ? x.weight : 0), 0);
  return { pct, sections };
}

module.exports = { emptyProfile, fromApplication, completeness };
