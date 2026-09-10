import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';

export interface SuccessModalDetail {
    label: string;
    value: string | number | undefined;
}

interface SuccessModalProps {
    visible: boolean;
    title?: string;
    details?: SuccessModalDetail[];
    buttonText?: string;
    onDismiss: () => void;
}

const SuccessModal: React.FC<SuccessModalProps> = ({
    visible,
    title = 'Success!',
    details = [],
    buttonText = 'Done',
    onDismiss,
}) => {
    return (
        <Modal
            accessibilityViewIsModal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={onDismiss}
        >
            <View style={styles.modalOverlay}>
                <View accessibilityRole="alert" style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{title}</Text>
                    </View>

                    {details.length > 0 && (
                        <View style={styles.receiptDetails}>
                            {details.map((detail, index) => (
                                <React.Fragment key={`${detail.label}-${index}`}>
                                    <Text style={styles.receiptLabel}>{detail.label}</Text>
                                    <Text style={styles.receiptValue}>{detail.value ?? ''}</Text>
                                </React.Fragment>
                            ))}
                        </View>
                    )}

                    <TouchableOpacity accessibilityRole="button" style={styles.dismissButton} onPress={onDismiss}>
                        <Text style={styles.dismissButtonText}>{buttonText}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 24,
        width: '85%',
        maxWidth: 400,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    modalHeader: {
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#0071BC',
    },
    receiptDetails: {
        marginBottom: 20,
    },
    receiptLabel: {
        fontSize: 14,
        color: '#666',
        marginTop: 12,
    },
    receiptValue: {
        fontSize: 18,
        fontWeight: '600',
        color: '#333',
    },
    dismissButton: {
        backgroundColor: '#00BCF0',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
    },
    dismissButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
    },
});

export default SuccessModal;
