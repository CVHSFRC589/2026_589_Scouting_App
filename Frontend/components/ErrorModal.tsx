import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';

interface ErrorModalProps {
    visible: boolean;
    title?: string;
    message: string;
    buttonText?: string;
    onDismiss: () => void;
}

const ErrorModal: React.FC<ErrorModalProps> = ({
    visible,
    title = 'Error',
    message,
    buttonText = 'OK',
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

                    <Text style={styles.messageText}>{message}</Text>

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
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#D32F2F',
    },
    messageText: {
        fontSize: 16,
        color: '#333',
        textAlign: 'center',
        marginBottom: 20,
        lineHeight: 22,
    },
    dismissButton: {
        backgroundColor: '#D32F2F',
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

export default ErrorModal;
