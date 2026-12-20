// Opens a private verification document in a new tab.
// The file needs the login token, so it is downloaded with fetch first.
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

export const openDocument = async (verificationId, index, token) => {
  const newTab = window.open('', '_blank')

  try {
    const response = await fetch(`${API_URL}/api/verification/${verificationId}/documents/${index}`, {
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.message || 'Could not open the document.')
    }

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)

    if (newTab) newTab.location.href = url
    else window.location.href = url
  } catch (err) {
    if (newTab) newTab.close()
    alert(err.message || 'Could not open the document.')
  }
}
