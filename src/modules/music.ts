//
// Music module
//

import { ChannelType, GuildMember, Message, BaseMessageOptions, MessagePayload, MessageReaction, ReactionCollector, Snowflake, StageChannel, TextChannel, User, VoiceChannel } from "discord.js";
import { AudioPlayer, AudioPlayerState, AudioPlayerStatus, AudioResource, createAudioPlayer, createAudioResource, entersState, VoiceConnection, VoiceConnectionDisconnectReason, VoiceConnectionState, VoiceConnectionStatus } from "@discordjs/voice";
import { deletedMessages, msToTime, newEmbed } from "../index.js";
import ytsr from "ytsr";
import play, { SoundCloudTrack } from "play-dl";
import ytdl from "@distube/ytdl-core";
import ytpl from "ytpl";
import { createRequire } from "node:module";
// import playdl from 'play-dl';
 
const require = createRequire(import.meta.url);
const scdl = require("soundcloud-downloader").default;

export const queues = new Map<Snowflake, Queue>();

export const name = "Music";

export async function load() {
    play.getFreeClientID().then((clientID: any) => {
        play.setToken({
          soundcloud : {
              client_id : clientID
          }
        })
    })
}

export function canModifyQueue(member: GuildMember) {
    return member.voice.channelId === member.guild.members.me?.voice.channelId;
}

function createReactionCollector(queue: Queue, track: Track, textChannel: TextChannel) {
    const filter = (_reaction: MessageReaction, user: User) => user.id !== textChannel.client.user?.id;
    queue.playingMessageCollector = queue.playingMessage?.createReactionCollector({
        filter,
        time: track.duration !== null ? track.duration : 600000
    });

    queue.playingMessageCollector?.on("collect", async (reaction: MessageReaction, user: User) => {
        if (!queue || !queue.playingMessage || deletedMessages.includes(queue.playingMessage.id) || !queue.voiceChannel) return;

        reaction.users.remove(user);

        const member = textChannel.guild.members.cache.get(user.id);
        if (!member) return;

        switch (reaction.emoji.name) {
            case "⏭": {
                if (!canModifyQueue(member)) return;
                queue.audioPlayer.stop();
                if (queue.voiceChannel.members.size >= 3)
                    textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a skip la chanson ⏩")] });
                break;
            }

            case "⏯": {
                if (!canModifyQueue(member)) return;
                if (queue.audioPlayer.state.status === AudioPlayerStatus.Playing) {
                    queue.audioPlayer.pause();
                    queue.playingMessage.react("⏸");
                    if (queue.voiceChannel.members.size >= 3)
                        textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a mis en pause la lecture ⏸")] });
                } else {
                    queue.audioPlayer.unpause();
                    if (queue.playingMessage.reactions.cache.has("⏸"))
                        queue.playingMessage.reactions.cache.get("⏸")!.remove();
                    if (queue.voiceChannel.members.size >= 3)
                        textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a repris la lecture ▶")] });
                }
                break;
            }

            case "⏸": {
                if (!canModifyQueue(member)) return;
                if (queue.audioPlayer.state.status === AudioPlayerStatus.Playing) {
                    queue.audioPlayer.pause();
                    queue.playingMessage.react("⏸");
                    if (queue.voiceChannel.members.size >= 3)
                        textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a mis en pause la lecture ⏸")] });
                } else {
                    queue.audioPlayer.unpause();
                    if (queue.playingMessage.reactions.cache.has("⏸"))
                        queue.playingMessage.reactions.cache.get("⏸")!.remove();
                    if (queue.voiceChannel.members.size >= 3)
                        textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a repris la lecture ▶")] });
                }
                break;
            }

            case "🔇": {
                if (!canModifyQueue(member)) return;
                if (queue.audioPlayer.state.status === AudioPlayerStatus.Idle) return;
                if (queue.volume <= 0) {
                    queue.volume = 100;
                    queue.audioPlayer.state.resource.volume?.setVolume(1);
                    if (queue.voiceChannel.members.size >= 3)
                        textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a unmute la lecture 🔊")] });
                } else {
                    queue.volume = 0;
                    queue.audioPlayer.state.resource.volume?.setVolume(0);
                    if (queue.voiceChannel.members.size >= 3)
                        textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a mute la lecture 🔇")] });
                }
                break;
            }

            case "🔉": {
                if (!canModifyQueue(member)) return;
                if (queue.audioPlayer.state.status === AudioPlayerStatus.Idle) return;
                if (queue.volume === 0) return;
                if (queue.volume - 10 <= 0) queue.volume = 0;
                else queue.volume = queue.volume - 10;
                queue.audioPlayer.state.resource.volume?.setVolume(queue.volume / 100);
                if (queue.voiceChannel.members.size >= 3)
                    textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a diminué le volume 🔉", "Le volume est maintenant à " + queue.volume + "%")] });
                break;
            }

            case "🔊": {
                if (!canModifyQueue(member)) return;
                if (queue.audioPlayer.state.status === AudioPlayerStatus.Idle) return;
                if (queue.volume === 100) return;
                if (queue.volume + 10 >= 100) queue.volume = 100;
                else queue.volume = queue.volume + 10;
                queue.audioPlayer.state.resource.volume?.setVolume(queue.volume / 100);
                if (queue.voiceChannel.members.size >= 3)
                    textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a augmenté le volume 🔊", "Le volume est maintenant à " + queue.volume + "%")] });
                break;
            }

            case "🔁": {
                if (!canModifyQueue(member)) return;
                // turn off loopSong
                queue.loopSong = false;
                if (queue.playingMessage.reactions.cache.has("🔂"))
                    queue.playingMessage.reactions.cache.get("🔂")!.remove();

                queue.loop = !queue.loop;
                if (queue.playingMessage.reactions.cache.has("🔁"))
                    queue.playingMessage.reactions.cache.get("🔁")!.remove();
                if (queue.loop)
                    queue.playingMessage.react("🔁");

                if (queue.voiceChannel.members.size >= 3)
                    textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a " + (queue.loop ? "activé" : "désactivé") + " la lecture en boucle 🔁")] });
                break;
            }

            case "🔂": {
                if (!canModifyQueue(member)) return;
                // turn off loop
                queue.loop = false;
                if (queue.playingMessage.reactions.cache.has("🔁"))
                    queue.playingMessage.reactions.cache.get("🔁")!.remove();

                queue.loopSong = !queue.loopSong;
                if (queue.playingMessage.reactions.cache.has("🔂"))
                    queue.playingMessage.reactions.cache.get("🔂")!.remove();
                if (queue.loopSong)
                    queue.playingMessage.react("🔂");

                if (queue.voiceChannel.members.size >= 3)
                    textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a " + (queue.loopSong ? "activé" : "désactivé") + " la lecture en boucle 🔂")] });
                break;
            }

            case "⏹": {
                if (!canModifyQueue(member)) return;
                if (queue.voiceChannel.members.size >= 3)
                    textChannel.send({ embeds: [newEmbed("info", user, member.displayName + " a arrêté la lecture ⏹")] });
                
                queue.stop();
                break;
            }
        }
    });

    queue.playingMessageCollector?.on("end", () => {
        if (queue.playingMessage && !deletedMessages.includes(queue.playingMessage.id)) {
            if (queue.audioPlayer.state.status === AudioPlayerStatus.Paused || track.duration === null) {
                createReactionCollector(queue, track, textChannel);
            }
        }
    });
}

export async function sendPlayingMessage(queue: Queue, track: Track, user: User) {
    if (!queue || !queue.textChannel || !queue.voiceChannel) return;

    try {
        queue.playingMessage = await queue.textChannel.send({
            embeds: [
                newEmbed(
                    "custom",
                    queue.voiceChannel.members.size >= 3 ? undefined : user,
                    "En cours 🎶",
                    "[" + track.title + "](" + track.url + ")" +
                    "\n\n**Demandé par:** " + track.requester.toString() + " ``" + track.requester.user.tag + "``" +
                    "\n\n**Durée:** ``" + (track.duration === null ? "◉ En direct" : msToTime(track.duration)) + "``" +
                    (queue.tracks[0] ? ("\n\n**Prochaine chanson:** [" + queue.tracks[0].title + "](" + queue.tracks[0].url + ")") : ""),
                    track.thumbnail,
                    "#69AFE9"
                )
            ],
        });

        createReactionCollector(queue, track, queue.textChannel);

        if (queue.playingMessage) await queue.playingMessage.react("⏯").catch(() => null);
        if (queue.playingMessage) await queue.playingMessage.react("⏹").catch(() => null);
        if (queue.playingMessage) await queue.playingMessage.react("⏭").catch(() => null);
        if (queue.playingMessage) await queue.playingMessage.react("🔇").catch(() => null);
        if (queue.playingMessage) await queue.playingMessage.react("🔉").catch(() => null);
        if (queue.playingMessage) await queue.playingMessage.react("🔊").catch(() => null);

        if (queue.playingMessage && queue.loop) await queue.playingMessage.react("🔁").catch(() => null);
        if (queue.playingMessage && queue.loopSong) await queue.playingMessage.react('🔂').catch(() => null);
    } catch (error) { console.error(error); }
}




//
// Music module - Queue section
//

/**
 * @param {number} time - time in millisecond(s)
 */
function wait(time: number) {
    return new Promise((resolve) => setTimeout(resolve, time));
}

/**
* Queue class
*/
export class Queue {
    public queueLock: boolean;
    public readyLock: boolean;
    public voiceConnection: VoiceConnection;
    public audioPlayer: AudioPlayer;
    public skipVotes: Snowflake[];
    public tracks: Array<Track>;
    public lastTrack: Track | undefined;
    public duration: number | null | undefined;
    public loop: boolean;
    public loopSong: boolean;
    public playingMessage: Message | undefined;
    public playingMessageCollector: ReactionCollector | undefined;
    public voiceChannel: VoiceChannel | StageChannel | undefined;
    public textChannel: TextChannel | undefined;
    public volume: number;

    public constructor(voiceConnection: VoiceConnection) {
        console.log("[Music] New queue created for " + voiceConnection.joinConfig.guildId + " guild");
        this.queueLock = false;
        this.readyLock = false;
        this.voiceConnection = voiceConnection;
        this.audioPlayer = createAudioPlayer();
        this.skipVotes = [];
        this.tracks = Array<Track>();
        this.loop = false;
        this.loopSong = false;
        this.volume = 100;
        this.voiceConnection.on("stateChange", async (_: any, newState: VoiceConnectionState) => {
            if (newState.status === VoiceConnectionStatus.Disconnected) {
                if (newState.reason === VoiceConnectionDisconnectReason.WebSocketClose && newState.closeCode === 4014) {
                    /*
                      If the WebSocket closed with a 4014 code, this means that we should not manually attempt to reconnect,
                      but there is a chance the connection will recover itself if the reason of the disconnect was due to
                      switching voice channels. This is also the same code for the bot being kicked from the voice channel,
                      so we allow 5 seconds to figure out which scenario it is. If the bot has been kicked, we should destroy
                      the voice connection.
                    */
                    try {
                        await entersState(this.voiceConnection, VoiceConnectionStatus.Connecting, 5_000);
                        // Probably moved voice channel
                    } catch {
                        this.voiceConnection.destroy();
                        // Probably removed from voice channel
                    }
                } else if (this.voiceConnection.rejoinAttempts < 5) {
                    /*
                      The disconnect in this case is recoverable, and we also have <5 repeated attempts so we will reconnect.
                    */
                    await wait((this.voiceConnection.rejoinAttempts + 1) * 5_000);
                    this.voiceConnection.rejoin();
                } else {
                    /*
                      The disconnect in this case may be recoverable, but we have no more remaining attempts - destroy.
                    */
                    this.voiceConnection.destroy();
                }
            } else if (newState.status === VoiceConnectionStatus.Destroyed) {
                /*
                  Once destroyed, stop the subscription
                */
                this.stop();
            } else if (!this.readyLock && (newState.status === VoiceConnectionStatus.Connecting || newState.status === VoiceConnectionStatus.Signalling)) {
                /*
                  In the Signalling or Connecting states, we set a 20 second time limit for the connection to become ready
                  before destroying the voice connection. This stops the voice connection permanently existing in one of these
                  states.
                */
                this.readyLock = true;
                try {
                    await entersState(this.voiceConnection, VoiceConnectionStatus.Ready, 20_000);
                } catch {
                    if (this.voiceConnection.state.status !== VoiceConnectionStatus.Destroyed) {
                        this.voiceConnection.destroy();

                        queues.delete(this.voiceConnection.joinConfig.guildId);
                        console.log("[Music] Deleted queue for " + this.voiceConnection.joinConfig.guildId + " guild");
                    }
                } finally {
                    this.readyLock = false;
                }
            }
        });

        // Configure audio player
        this.audioPlayer.on('stateChange', (oldState: AudioPlayerState, newState: AudioPlayerState) => {
            if (newState.status === AudioPlayerStatus.Idle && oldState.status !== AudioPlayerStatus.Idle) {
                // If the Idle state is entered from a non-Idle state, it means that an audio resource has finished playing.
                // The queue is then processed to start playing the next track, if one is available.
                (oldState.resource as AudioResource<Track>).metadata.onFinish();
                void this.processQueue();
            } else if (newState.status === AudioPlayerStatus.Playing) {
                // If the Playing state has been entered, then a new track has started playback.
                (newState.resource as AudioResource<Track>).metadata.onStart();
            }
        });

        this.audioPlayer.on('error', (error: { message: string; name: string; resource: any; }) => (error.resource as AudioResource<Track>).metadata.onError(error));

        voiceConnection.subscribe(this.audioPlayer);
    }

    public sendMessage(options: string | MessagePayload | BaseMessageOptions): Promise<Message<true>> | undefined {
        return this.textChannel?.send(options);
    }

    /**
     * Get the duration of the queue by calculating the duration of each track
     * 
     * @param withCurrentTrackLeftDuration The duration of the current track left to play will be added to the duration
     * @returns {number} - duration in millisecond(s)
    */
    public getDuration(withCurrentTrackLeftDuration? : boolean): number | null {
        let duration = 0;
        // for each track, add the duration to the duration variable
        for (let i = 0; i < this.tracks.length; i++) {
            if (this.tracks[i]?.duration === null) 
                return null;
            duration += this.tracks[i]?.duration!;
        }


        if (withCurrentTrackLeftDuration && this.audioPlayer.state.status === AudioPlayerStatus.Playing) {
            const resource = (this.audioPlayer.state.resource as AudioResource<Track>);
            const currentTrackDuration = resource.metadata.duration;
            const playbackDuration = resource.playbackDuration;

            if (currentTrackDuration === null)
                return null;

            duration += currentTrackDuration - playbackDuration;
        }

        return duration;
    }

    /**
     * Skip the current track.
     */
    public skip() {
        // turn off loopSong
        this.loopSong = false;
        if (this.playingMessage && this.playingMessage.reactions.cache.has("🔁")) {
            this.playingMessage.reactions.cache.get("🔁")?.remove();
        }

        this.duration = this.getDuration()

        this.audioPlayer.stop();
    }

    /**
     * Skip to the desired provided track index.
     * 
     * @returns {number} - 
     */
    public skipTo(index: number): boolean {
        if (index < 0 || index > this.tracks.length)
            return false;

        if (this.loop) {
            for (let i = 0; i < index - 1; i++) {
                this.tracks.push(this.tracks.shift()!);
            }
        } else {
            this.tracks = this.tracks.slice(index - 1);
        }

        this.skip();
        return true;
    }

    public votesNeeded() {
        return Math.ceil(((this.voiceChannel?.members.size || 0) ) / 2);
    }

    /**
     * If there is enough votes, skip the current track or add a vote using the id provided.
     * 
     * @returns {number} - number of votes left (null if song as been skipped)
     */
    public voteSkip(userId: Snowflake): number | null {
        if (this.audioPlayer.state.status === AudioPlayerStatus.Idle || !this.audioPlayer.state.resource) return -1;

        const votesNeeded = this.votesNeeded();

        // if votes are enough, skip and clear votes count
        if (this.skipVotes.length + 1 >= votesNeeded) {
            this.skip();

            this.skipVotes = [];
            return null;
        }

        // add user id to votes array
        this.skipVotes.push(userId);

        return votesNeeded - this.skipVotes.length;
    }

    /**
     * Stops audio playback and empties the queue
     */
    public stop() {
        this.queueLock = true;
        this.tracks = [];
        this.duration = undefined;
        this.audioPlayer.stop(true);
        this.queueLock = false;
    }

    /**
     * Adds a new Track to the queue.
     *
     * @param track The track to add to the queue
     */
    public enqueue(track: Track) {
        this.tracks.push(track);
        if (this.duration === undefined)
            this.duration = track.duration;
        void this.processQueue();
    }

    /**
     * Attempts to play a Track from the queue
     */
    public async processQueue(): Promise<any> {
        // If the queue is locked (already being processed), is empty, or the audio player is already playing something, return
        if (this.queueLock || this.audioPlayer.state.status !== AudioPlayerStatus.Idle || (this.tracks.length === 0 && !this.loopSong && !this.loop)) {
            return;
        }
        // Lock the queue to guarantee safe access
        this.queueLock = true;

        // Take the first item from the queue. This is guaranteed to exist due to the non-empty check above.
        let nextTrack = this.tracks[0];

        if (!this.lastTrack) this.lastTrack = nextTrack;

        if (this.loopSong || (this.loop && this.tracks.length === 0)) {
            nextTrack = this.lastTrack;
        } else {
            this.tracks.shift();
        } 

        // If we are looping the queue, add the last track back to the end of the queue
        if (this.loop && this.lastTrack && this.tracks.length !== 0) {
            this.tracks.push(this.lastTrack);
        }

        try {
            // Attempt to convert the Track into an AudioResource (i.e. start streaming the video)
            const resource = await nextTrack!.createAudioResource(this.voiceChannel?.type !== ChannelType.GuildStageVoice);
            this.audioPlayer.play(resource);
            this.skipVotes = [];
            this.lastTrack = nextTrack;
            this.queueLock = false;
        } catch (error) {
            // If an error occurred, try the next item of the queue instead
            nextTrack?.onError(error);
            this.queueLock = false;
            return this.processQueue();
        }
    }
}




//
// Music module - Track section
//

/**
 * This is the data required to create a Track object
 */
export interface TrackData {
    url: string;
    type: string;
    title: string;
    duration: number | null;
    thumbnail: string;
    requester: GuildMember;
    onStart: () => void;
    onFinish: () => void;
    onError: (error: any) => void;
}

// eslint-disable-next-line @typescript-eslint/no-empty-function
const noop = () => { };

/**
 * A Track represents information about a YouTube video (in this context) that can be added to a queue.
 * It contains the URL, type, title, duration, thumbnail, requester of the video, as well as functions onStart, onFinish, onError, that act
 * as callbacks that are triggered at certain points during the track's lifecycle.
 *
 * Rather than creating an AudioResource for each video immediately and then keeping those in a queue,
 * we use tracks as they don't pre-emptively load the videos. Instead, once a Track is taken from the
 * queue, it is converted into an AudioResource just in time for playback.
 */
export class Track implements TrackData {
    public readonly url: string;
    public readonly type: string;
    public readonly title: string;
    public readonly duration: number | null;
    public readonly thumbnail: string;
    public readonly requester: GuildMember;
    public readonly onStart: () => void;
    public readonly onFinish: () => void;
    public readonly onError: (error: any) => void;

    private constructor({ url, type, title, duration, thumbnail, requester, onStart, onFinish, onError }: TrackData) {
        this.url = url;
        this.type = type;
        this.title = title;
        this.duration = duration;
        this.thumbnail = thumbnail;
        this.requester = requester;
        this.onStart = onStart;
        this.onFinish = onFinish;
        this.onError = onError;
    }

    /**
     * Creates an AudioResource from this Track.
     * @returns audio resource
     */
    public createAudioResource(inlineVolume?: boolean): Promise<AudioResource<Track>> {
        return new Promise(async (resolve, reject) => {
            let stream = null;
            try {
                if (this.url.includes("soundcloud.com")) {
                    let sc_info = await play.soundcloud(this.url);
                    if (sc_info instanceof SoundCloudTrack) 
                        stream = await play.stream_from_info(sc_info);
                } else {
                    stream = await play.stream(this.url);
                }
            } catch (onError) {
                reject(new Error('No readable stream'));
                return;
            }

            if (stream && stream.stream) {
                resolve(createAudioResource(stream.stream, {
                    inputType: stream.type,
                    metadata: this,
                    inlineVolume: inlineVolume
                }));
            }
        });
    }

    /**
     * Creates a Track from a video URL or title and lifecycle callback methods.
     *
     * @param {string} query The URL or title of the song
     * @param {string} type The type of the song
     * @param {GuildMember} requester The requester of the song
     * @param {noop} methods Lifecycle callbacks
     * @returns The created Track
     */
    public static async from(query: string, type: string | undefined, requester: GuildMember, methods: Pick<Track, 'onStart' | 'onFinish' | 'onError'>): Promise<Track | null> {
        let url = "";
        let title = "Unknown Track";
        let duration: number | null = 0;
        let thumbnail = "";

        function isValidHttpUrl(string: string) {
            try {
                let url = new URL(string);
                return url.protocol === "http:" || url.protocol === "https:";
            } catch (_) {
                return false;
            }
        }

        if (type === undefined) {
            if (query.startsWith('https://www.youtube.com/') || query.startsWith('https://youtu.be/') || query.startsWith('https://m.youtube.com/')) {
                type = 'YouTube';
                url = query;
            } else if (query.startsWith('https://music.youtube.com/')) {
                type = 'YouTube';
                url = query;
            } else if (scdl.isValidUrl(query)) {
                type = 'SoundCloud';
                url = query;
            } else if (query.startsWith('https://open.spotify.com/') || query.startsWith('https://spotify.com')) {
                // const trackInfo = await spotifyUrlInfo.getData(query);
                // const filters1 = await ytsr.getFilters(`${trackInfo.name} ${trackInfo.artists ? " - " + trackInfo.artists[0].name : ""}`);
                // const filter1 = filters1.get('Type')?.get('Video');
                // if (!filter1?.url) return null;
                // const results = await ytsr(filter1.url, { limit: 1 });
                // const result: any = results.items[0];
                type = 'Unknown';
                // info.url = result.url;
                url = query;
            } else if (isValidHttpUrl(query)) {
                // TODO: others url types handling
                type = 'Unknown';
                url = query;
            } else {
                const filters1 = await ytsr.getFilters(query);
                const filter1 = filters1.get('Type')?.get('Video');
                if (!filter1?.url) return null;
                const results = await ytsr(filter1.url, { limit: 1 });
                const result: any = results.items[0];
                type = 'YouTube';
                url = result.url;
            }
        } else {
            url = query;
        }

        switch (type) {
            case 'YouTube': {
                const trackInfo = await ytdl.getInfo(url);
                url = trackInfo.videoDetails.video_url;
                title = trackInfo.videoDetails.title;
                const durationSeconds = parseInt(trackInfo.videoDetails.lengthSeconds);
                duration = durationSeconds > 0 ? durationSeconds * 1000 : null;
                thumbnail = trackInfo.videoDetails.thumbnails[0] ? trackInfo.videoDetails.thumbnails[0].url : "";
                break;
            }
            case 'SoundCloud': {
                const trackInfo = await scdl.getInfo(url);
                url = trackInfo.permalink_url;
                title = trackInfo.title;
                duration = trackInfo.duration;
                thumbnail = trackInfo.artwork_url;
                break;
            }
        }

        // The methods are wrapped so that we can ensure that they are only called once.
        const wrappedMethods = {
            onStart() {
                wrappedMethods.onStart = noop;
                methods.onStart();
            },
            onFinish() {
                wrappedMethods.onFinish = noop;
                methods.onFinish();
            },
            onError(error: Error) {
                wrappedMethods.onError = noop;
                methods.onError(error);
            },
        };

        return new Track({
            url: url,
            type: type,
            title: title,
            duration: duration,
            thumbnail: thumbnail,
            requester: requester,
            ...wrappedMethods,
        });
    }
}




//
// Music module - Playlist section
//

/**
 * This is the data required to create a Playlist object
 */
export interface PlaylistData {
    url: string;
    type: string;
    title: string;
    duration: number | null;
    thumbnail: string;
    requester: GuildMember;
    tracks: Array<Track>;
}

/**
 * A Playlist represents information about a YouTube playlist (in this context) that contains songs that can be added to a queue.
 * It contains the URL, type, title, duration, thumbnail and requester of the playlist, as well as the tracks.
 */
export class Playlist implements PlaylistData {
    public readonly url: string;
    public readonly type: string;
    public readonly title: string;
    public readonly duration: number | null;
    public readonly thumbnail: string;
    public readonly requester: GuildMember;
    public readonly tracks: Array<Track>;

    private constructor({ url, type, title, duration, thumbnail, requester, tracks }: PlaylistData) {
        this.url = url;
        this.type = type;
        this.title = title;
        this.duration = duration;
        this.thumbnail = thumbnail;
        this.requester = requester;
        this.tracks = tracks;
    }

    /**
     * Creates a Playlist from a playlist URL.
     * @param {string} query The URL or title of the playlist
     * @param {string} type The type of the playlist
     * @param {number} limit The limit of the playlist
     * @param {GuildMember} requester The requester of the playlist
     * @param {noop} methods Lifecycle callbacks
     * @returns The created Playlist
     */
    public static async from(query: string, type: string | undefined, limit: number, requester: GuildMember, methods: Pick<Track, "onStart" | "onFinish" | "onError">): Promise<Playlist | null> {
        let url = "";
        let title = "Unknown Playlist";
        let thumbnail = "";
        let duration: number | null = 0;
        let tracks = Array<Track>();

        function isValidHttpUrl(string: string) {
            try {
                let url = new URL(string);
                return url.protocol === "http:" || url.protocol === "https:";
            } catch (_) {
                return false;
            }
        }

        const YouTubePlaylistRegex = /(?:https?:\/\/)?(?:www\.)?(?:m\.)?(?:music\.)?youtu(?:be)?\.(?:com|be)\/playlist\?(?:list=)([a-zA-Z0-9_-]{34})/;
        const SpotifyPlaylistRegex = /^.*(https:\/\/open\.spotify\.com\/playlist)([^#]*).*/gi;

        if (type === undefined) {
            if (YouTubePlaylistRegex.test(query)) {
                type = 'YouTube';
                url = query;
            } else if (scdl.isPlaylistURL(query)) {
                type = 'SoundCloud';
                url = query;
            } else if (SpotifyPlaylistRegex.test(query)) {
                type = 'Spotify';
                url = query;
            } else if (isValidHttpUrl(query)) {
                // TODO: others url types handling
                type = 'Unknown';
                url = query;
            } else {
                const filters1 = await ytsr.getFilters(query);
                const filter1 = filters1.get('Type')?.get('Playlist');
                if (!filter1?.url)
                    return null; // Subject to issues
                
                const results = await ytsr(filter1.url, { limit: 1 });
                const result: any = results.items[0];
                type = 'YouTube';
                url = result.url;
            }
        } else {
            url = query;
        }

        switch (type) {
            case 'YouTube': {
                const playlist = await ytpl(url, { limit: limit });
                url = playlist.url;
                for (const item of playlist.items) {
                    const track = await Track.from(item.url, 'YouTube', requester, methods);
                    if (!track)
                        continue;
                    
                    if (track.duration == null) {
                        duration = null;
                    } else if (duration !== null) {
                        duration += track.duration;
                    }

                    tracks.push(track);
                }
                if (tracks.length === 0) {
                    return null; // Subject to issues
                }

                title = "Playlist YouTube - " + (playlist.title || tracks[0]!.title);
                thumbnail = playlist.bestThumbnail.url || tracks[0]!.thumbnail;
                break;
            }

            case 'SoundCloud': {
                // TODO: requester.client.config.optional_soundcloud_client_id
                const playlist = await scdl.getSetInfo(url);
                url = playlist.permalink_url;
                const playlistLimitedTracks = playlist.tracks.slice(0, limit);
                for (const trackInfo of playlistLimitedTracks) {
                    const track = await Track.from(trackInfo.permalink_url, 'SoundCloud', requester, methods);
                    if (!track)
                        continue;

                    if (track.duration == null) {
                        duration = null;
                    } else if (duration !== null) {
                        duration += track.duration;
                    }

                    tracks.push(track);
                }
                if (tracks.length === 0) {
                    return null; // Subject to issues
                }

                title = "Playlist SoundCloud - " + (playlist.label_name || tracks[0]!.title)
                thumbnail = playlist.artwork_url || tracks[0]!.thumbnail;
                break;
            }

            case 'Spotify': {
                // let spot = await playdl.spotify(url);
                // if (spot.type === 'playlist') {
                //     spot = spot as playdl.SpotifyPlaylist;
                // } else {
                //     return null; // Subject to issues
                // }
                // url = spot.url;
                // const playlistTracks = await spot.all_tracks();
                // const playlistLimitedTracks = playlistTracks.slice(0, limit);
                // for (const spotifyTrack of playlistLimitedTracks) {
                //     const track = await Track.from(`${spotifyTrack.name} - ${spotifyTrack.artists[0]?.name || ""}`, undefined, requester, methods);
                //     if (!track) continue;
                    
                //     if (track.duration == null) {
                //        duration = null;
                //     } else if (duration !== null) {
                //        duration += track.duration;
                //      }
                //     tracks.push(track);
                // }
                // if (tracks.length === 0) {
                //     return null; // Subject to issues
                // }

                // title = "Playlist Spotify - " + (spot.name || tracks[0]!.title);
                // thumbnail = spot.thumbnail.url || tracks[0]!.thumbnail;
                break;
            }
        }

        return new Playlist({
            url: url,
            type: type,
            title: title,
            duration: duration,
            thumbnail: thumbnail,
            requester: requester,
            tracks: tracks
        });
    }
}