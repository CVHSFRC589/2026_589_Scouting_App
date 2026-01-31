import { StyleSheet } from 'react-native';


export const colors = {
  primary: '#0071bc',
  primaryLight: '#e6f2fa',
  border: '#d1d5db',
  borderFocus: '#0071bc',
  background: '#ffffff',
  backgroundSecondary: '#f9fafb',
  text: '#1f2937',
  textPlaceholder: '#9ca3af',
  error: '#dc2626',
};


export const inputStyles = StyleSheet.create({

  input: {
    width: '100%',
    height: 44,
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.text,
    marginBottom: 12,
  },

  // Search input with bottom border only
  searchInput: {
    height: 44,
    backgroundColor: colors.backgroundSecondary,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.text,
  },

  // Container for input with icon
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: colors.background,
    borderColor: colors.primary,
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 10,
  },

  // Input inside a container (no border, flexible width)
  inputInContainer: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: colors.text,
    paddingHorizontal: 8,
  },

  // Multiline text area
  textArea: {
    width: '100%',
    minHeight: 100,
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
});