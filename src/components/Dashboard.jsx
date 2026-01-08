import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, onSnapshot, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import './Dashboard.css';

const Dashboard = () => {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedMessages, setExpandedMessages] = useState({});

  // Toggle message expansion
  const toggleMessageExpansion = (id) => {
    setExpandedMessages(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Fetch contacts from Firebase in real-time
  useEffect(() => {
    setLoading(true);
    
    const q = query(
      collection(db, 'contacts'),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const contactsData = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const contact = {
          id: doc.id,
          ...data,
          timestamp: data.timestamp?.toDate() || new Date(),
        };
        contactsData.push(contact);
      });

      setContacts(contactsData);
      setLoading(false);
    });

    // Cleanup subscription
    return () => unsubscribe();
  }, []);

  // Mark as read
  const markAsRead = async (id) => {
    try {
      await updateDoc(doc(db, 'contacts', id), {
        read: true,
      });
      // Update local state
      setContacts(prev => prev.map(contact => 
        contact.id === id ? { ...contact, read: true } : contact
      ));
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  // Delete contact
  const deleteContact = async (id) => {
    if (window.confirm('Are you sure you want to delete this message?')) {
      try {
        await deleteDoc(doc(db, 'contacts', id));
        // Update local state
        setContacts(prev => prev.filter(contact => contact.id !== id));
        // Remove from expanded messages
        setExpandedMessages(prev => {
          const newExpanded = { ...prev };
          delete newExpanded[id];
          return newExpanded;
        });
      } catch (error) {
        console.error('Error deleting contact:', error);
      }
    }
  };

  // Format date
  const formatDate = (date) => {
    if (!date) return 'N/A';
    return format(date, 'dd MMM yyyy, hh:mm a');
  };

  // Format phone number
  const formatPhone = (phone) => {
    if (!phone) return 'N/A';
    // Remove any non-digit characters
    const cleaned = phone.replace(/\D/g, '');
    
    if (cleaned.length === 10) {
      return cleaned.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
    } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return cleaned.replace(/(\d{1})(\d{3})(\d{3})(\d{4})/, '+$1 ($2) $3-$4');
    } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
      return cleaned.replace(/(\d{2})(\d{5})(\d{5})/, '+$1 $2 $3');
    }
    
    return phone;
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>📨 Contact Messages Dashboard</h1>
        <p>Real-time monitoring of all contact form submissions</p>
      </header>

      {/* Messages Table */}
      <div className="messages-container">
        <div className="table-header">
          <h2>All Messages ({contacts.length})</h2>
          <div className="table-info">
            <i className="fas fa-sync"></i> Real-time Updates Active
          </div>
        </div>

        {loading ? (
          <div className="loading">
            <i className="fas fa-spinner fa-spin"></i>
            <p>Loading messages...</p>
          </div>
        ) : contacts.length === 0 ? (
          <div className="empty-state">
            <i className="fas fa-inbox"></i>
            <h3>No messages yet</h3>
            <p>Contact form submissions will appear here automatically.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="messages-table">
              <thead>
                <tr>
                  <th className="status-col">Status</th>
                  <th className="name-col">Full Name</th>
                  <th className="email-col">Email</th>
                  <th className="phone-col">Phone</th>
                  <th className="location-col">Location</th>
                  <th className="message-col">Message</th>
                  <th className="date-col">Date & Time</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => (
                  <React.Fragment key={contact.id}>
                    <tr className={!contact.read ? 'unread-row' : ''}>
                      <td className="status-col">
                        <div className="status-cell">
                          {!contact.read ? (
                            <span className="status-badge unread">
                              <i className="fas fa-circle"></i> New
                            </span>
                          ) : (
                            <span className="status-badge read">
                              <i className="fas fa-check-circle"></i> Read
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="name-col">
                        <div className="name-cell">
                          <div className="avatar-small">
                            {contact.name?.charAt(0).toUpperCase() || '?'}
                          </div>
                          <div>
                            <strong>{contact.name || 'Unknown'}</strong>
                          </div>
                        </div>
                      </td>
                      <td className="email-col">
                        <div className="email-cell">
                          <a href={`mailto:${contact.email}`}>
                            <i className="fas fa-envelope"></i>
                            {contact.email || 'N/A'}
                          </a>
                        </div>
                      </td>
                      <td className="phone-col">
                        <div className="phone-cell">
                          {contact.phone ? (
                            <a href={`tel:${contact.phone}`}>
                              <i className="fas fa-phone"></i>
                              {formatPhone(contact.phone)}
                            </a>
                          ) : (
                            <span className="no-phone">No phone</span>
                          )}
                        </div>
                      </td>
                      <td className="location-col">
                        <div className="location-cell">
                          <i className="fas fa-map-marker-alt"></i>
                          {contact.location || contact.subject || 'N/A'}
                        </div>
                      </td>
                      <td className="message-col">
                        <div className="message-cell">
                          <div className="message-content">
                            {contact.message ? (
                              expandedMessages[contact.id] || contact.message.length <= 100 ? 
                                contact.message : 
                                `${contact.message.substring(0, 100)}...`
                            ) : 'No message'}
                          </div>
                          {contact.message && contact.message.length > 100 && (
                            <button 
                              className="expand-btn"
                              onClick={() => toggleMessageExpansion(contact.id)}
                            >
                              {expandedMessages[contact.id] ? 'Show Less' : 'Read More'}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="date-col">
                        <div className="date-cell">
                          <div className="date-time">
                            <i className="far fa-clock"></i>
                            {formatDate(contact.timestamp)}
                          </div>
                        </div>
                      </td>
                      <td className="actions-col">
                        <div className="action-buttons-cell">
                          {!contact.read && (
                            <button 
                              className="btn-icon mark-read"
                              onClick={() => markAsRead(contact.id)}
                              title="Mark as read"
                            >
                              <i className="fas fa-check"></i>
                            </button>
                          )}
                          <a 
                            href={`mailto:${contact.email}`}
                            className="btn-icon reply"
                            title="Reply via email"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <i className="fas fa-reply"></i>
                          </a>
                          <button 
                            className="btn-icon delete"
                            onClick={() => deleteContact(contact.id)}
                            title="Delete message"
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="dashboard-footer">
        <div className="footer-info">
          <p>
            <i className="fas fa-database"></i>
            Data updates in real-time from Firebase
          </p>
        </div>
        <div className="footer-actions">
          <button className="btn btn-secondary" onClick={() => window.location.reload()}>
            <i className="fas fa-sync"></i> Refresh
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;