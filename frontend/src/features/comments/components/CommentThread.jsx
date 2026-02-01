import React, { useState, useEffect } from 'react';
import { api } from '../../../lib/api';
import Button from '../../../components/ui/Button';
import { useToast } from '../../../components/ui/ToastProvider';
import './CommentThread.css';
import { MessageCircle } from 'lucide-react';

const CommentItem = ({ comment, onReply, onVote, onDelete, currentUserId }) => {
    const [showReplyForm, setShowReplyForm] = useState(false);
    const [replyBody, setReplyBody] = useState('');

    const handleReplySubmit = (e) => {
        e.preventDefault();
        onReply(comment.id, replyBody);
        setReplyBody('');
        setShowReplyForm(false);
    };

    return (
        <div className="comment-item">
            <div className="comment-header">
                <span className="comment-user">{comment.user_name}</span>
                <span className="comment-date">{new Date(comment.created_at).toLocaleString()}</span>
            </div>
            <div className="comment-body">{comment.body}</div>
            <div className="comment-actions">
                <button className={`vote-btn ${comment.user_voted ? 'voted' : ''}`} onClick={() => onVote(comment.id)}>
                    ▲ {comment.votes_count}
                </button>
                <button className="action-btn" onClick={() => setShowReplyForm(!showReplyForm)}>Reply</button>
                {currentUserId === comment.user_id && (
                    <button className="action-btn delete" onClick={() => onDelete(comment.id)}>Delete</button>
                )}
            </div>

            {showReplyForm && (
                <form className="reply-form" onSubmit={handleReplySubmit}>
                    <textarea
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder="Write a reply..."
                        required
                    />
                    <div className="reply-form-actions">
                        <Button type="submit" size="sm">Post Reply</Button>
                        <Button type="button" variant="secondary" size="sm" onClick={() => setShowReplyForm(false)}>Cancel</Button>
                    </div>
                </form>
            )}

            {comment.replies && comment.replies.length > 0 && (
                <div className="comment-replies">
                    {comment.replies.map((reply) => (
                        <CommentItem
                            key={reply.id}
                            comment={reply}
                            onReply={onReply}
                            onVote={onVote}
                            onDelete={onDelete}
                            currentUserId={currentUserId}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

const CommentThread = ({ postId, episodeId }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { notify } = useToast();
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

    const fetchComments = async () => {
        try {
            const token = localStorage.getItem('token');
            const data = await api.get(`/posts/${postId}/episodes/${episodeId}/comments`, token);
            setComments(data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchComments();
    }, [postId, episodeId]);

    const handleCreateComment = async (e) => {
        e.preventDefault();
        try {
            const token = localStorage.getItem('token');
            await api.post(`/posts/${postId}/episodes/${episodeId}/comments`, { body: newComment }, token);
            setNewComment('');
            fetchComments();
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const handleReply = async (parentID, body) => {
        try {
            const token = localStorage.getItem('token');
            await api.post(`/comments/${parentID}/replies`, { body }, token);
            fetchComments();
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const handleVote = async (commentID) => {
        try {
            const token = localStorage.getItem('token');
            await api.post(`/comments/${commentID}/vote`, {}, token);
            fetchComments();
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const handleDelete = async (commentID) => {
        if (!window.confirm('Are you sure you want to delete this comment?')) return;
        try {
            const token = localStorage.getItem('token');
            await api.delete(`/comments/${commentID}`, token);
            fetchComments();
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    if (loading) return <div className="animate-pulse">Loading comments...</div>;

    return (
        <div className="comment-thread">
            <h3 className="thread-title">Comments</h3>

            <form className="main-comment-form" onSubmit={handleCreateComment}>
                <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Share your thoughts or ask a question..."
                    required
                />
                <Button type="submit">Post Comment</Button>
            </form>

            <div className="comments-list">
                {comments.length === 0 ? (
                    <div className="empty-state">
                        <MessageCircle className="empty-state-icon" />
                        <h4 className="empty-state-title">No comments yet</h4>
                        <p className="empty-state-text">Be the first to start a discussion.</p>
                    </div>
                ) : (
                    comments.map((comment) => (
                        <CommentItem
                            key={comment.id}
                            comment={comment}
                            onReply={handleReply}
                            onVote={handleVote}
                            onDelete={handleDelete}
                            currentUserId={currentUser.id}
                        />
                    ))
                )}
            </div>
        </div>
    );
};

export default CommentThread;
