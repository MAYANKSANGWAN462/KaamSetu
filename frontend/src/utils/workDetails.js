// Purpose: The server saves work details as a whole: what is not sent becomes empty. So every
// form starts from what is there and sends all of it back.
export const keepDetails = (profile) => ({
  wage: profile?.wage,
  location: profile?.location,
  yearsOfExperience: profile?.yearsOfExperience || 0,
  availabilityDays: profile?.availability?.days || [],
  availabilityNote: profile?.availability?.note || '',
})
